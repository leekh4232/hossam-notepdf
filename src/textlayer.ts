// The invisible text over the page images, which makes a PDF searchable.
import { PDFDocument, PDFFont, PDFHexString, PDFName, PDFOperator, PDFPage, PDFRef, TextRenderingMode, beginText, endText, popGraphicsState, pushGraphicsState, setCharacterSqueeze, setFontAndSize, setTextMatrix, setTextRenderingMode, showText } from '@cantoo/pdf-lib';
import type { TextRun } from './convert';

// pdf-lib works in points; the page and the runs are in CSS px (1/96 in).
export const PT_PER_CSS_PX = 0.75;

const CODES_PER_FONT = 255;
const clusters = new Intl.Segmenter('ko', { granularity: 'grapheme' });

// A piece of a run in one font: its encoded text and its width at size 1.
interface Piece {
  font: PDFRef;
  hex: PDFHexString;
  width: number;
}

export class TextLayer {
  private readonly supported: Set<number>;
  private readonly widths = new Map<number, number>();
  // Characters the font lacks (✓, emoji, rare Hanja) in the order they appear.
  // The text is never drawn, so blank glyphs that name the character will do.
  private readonly blanks: string[] = [];
  private readonly blankFonts: PDFRef[] = [];

  constructor(private readonly pdf: PDFDocument, private readonly font: PDFFont) {
    this.supported = new Set(font.getCharacterSet());
  }

  // Writes each run stretched horizontally to the width it has on the image, so
  // a selection lines up with what is shown.
  draw(page: PDFPage, runs: TextRun[], pageHeightPt: number): void {
    const names = new Map<PDFRef, PDFName>();
    const nameOf = (font: PDFRef): PDFName => {
      const name = names.get(font) ?? page.node.newFontDictionary('Text', font);
      names.set(font, name);
      return name;
    };
    for (const run of runs) {
      const pieces = this.piecesOf(run.t);
      if (pieces.length === 0) {
        continue;
      }
      const size = Math.max(1, run.fs * PT_PER_CSS_PX);
      const natural = pieces.reduce((sum, piece) => sum + piece.width, 0) * size;
      const target = run.w * PT_PER_CSS_PX;
      const squeeze = natural > 0 ? Math.max(1, Math.min(1000, (target / natural) * 100)) : 100;
      // Baseline about a third of an em below the middle of the line box.
      const baseline = run.y + run.h / 2 + run.fs * 0.35;
      const operators: PDFOperator[] = [
        pushGraphicsState(),
        beginText(),
        setTextRenderingMode(TextRenderingMode.Invisible),
        setCharacterSqueeze(squeeze),
        setTextMatrix(1, 0, 0, 1, run.x * PT_PER_CSS_PX, pageHeightPt - baseline * PT_PER_CSS_PX),
      ];
      for (const piece of pieces) {
        operators.push(setFontAndSize(nameOf(piece.font), size), showText(piece.hex));
      }
      page.pushOperators(...operators, endText(), popGraphicsState());
    }
  }

  private piecesOf(source: string): Piece[] {
    const text = source.replace(/\t/g, '    ').replace(/\p{Zs}/gu, ' ');
    if (!text.trim()) {
      return [];
    }
    const pieces: Piece[] = [];
    let known = '';
    const flush = () => {
      if (known) {
        pieces.push({ font: this.font.ref, hex: this.font.encodeText(known), width: this.widthOf(known) });
        known = '';
      }
    };
    for (const cluster of this.isKnown(text) ? [text] : Array.from(clusters.segment(text), (part) => part.segment)) {
      if (this.isKnown(cluster)) {
        known += cluster;
      } else if (/[^\p{C}\p{M}]/u.test(cluster)) {
        flush();
        pieces.push(this.blankFor(cluster));
      }
      // Else control characters and an icon font's private codes: no text.
    }
    flush();
    return pieces;
  }

  private isKnown(text: string): boolean {
    return Array.from(text).every((ch) => this.supported.has(ch.codePointAt(0) ?? 0));
  }

  // Summed from per-character advances (cached), which is far cheaper than
  // shaping every run and accurate enough for the stretch factor.
  private widthOf(text: string): number {
    let width = 0;
    for (const ch of text) {
      const code = ch.codePointAt(0) ?? 0;
      let w = this.widths.get(code);
      if (w === undefined) {
        w = this.font.widthOfTextAtSize(ch, 1);
        this.widths.set(code, w);
      }
      width += w;
    }
    return width;
  }

  private blankFor(cluster: string): Piece {
    let index = this.blanks.indexOf(cluster);
    if (index < 0) {
      index = this.blanks.push(cluster) - 1;
      if (index % CODES_PER_FONT === 0) {
        this.blankFonts.push(this.pdf.context.nextRef());
      }
    }
    return {
      font: this.blankFonts[Math.floor(index / CODES_PER_FONT)],
      hex: PDFHexString.of(hex((index % CODES_PER_FONT) + 1, 2)),
      width: 1,
    };
  }

  // Writes the fonts of the blank glyphs once all pages are drawn.
  finish(): void {
    const { context } = this.pdf;
    if (this.blankFonts.length === 0) {
      return;
    }
    const glyph = context.register(context.stream('1000 0 d0'));
    this.blankFonts.forEach((ref, i) => {
      const chars = this.blanks.slice(i * CODES_PER_FONT, (i + 1) * CODES_PER_FONT);
      const names = chars.map((_, code) => `g${code + 1}`);
      const lines = chars.map((cluster, code) => `<${hex(code + 1, 2)}> <${Array.from({ length: cluster.length }, (_, k) => hex(cluster.charCodeAt(k), 4)).join('')}>`);
      const blocks: string[] = [];
      for (let at = 0; at < lines.length; at += 100) {
        const block = lines.slice(at, at + 100);
        blocks.push(`${block.length} beginbfchar\n${block.join('\n')}\nendbfchar`);
      }
      const cmap =
        '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /Blank def\n/CMapType 2 def\n' +
        `1 begincodespacerange\n<00> <FF>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
      context.assign(
        ref,
        context.obj({
          Type: 'Font',
          Subtype: 'Type3',
          FontBBox: [0, 0, 1000, 1000],
          FontMatrix: [0.001, 0, 0, 0.001, 0, 0],
          CharProcs: Object.fromEntries(names.map((name) => [name, glyph])),
          Encoding: { Type: 'Encoding', Differences: [1, ...names.map((name) => PDFName.of(name))] },
          FirstChar: 1,
          LastChar: chars.length,
          Widths: chars.map(() => 1000),
          Resources: {},
          ToUnicode: context.register(context.flateStream(cmap)),
        })
      );
    });
  }
}

const hex = (value: number, digits: number): string => value.toString(16).toUpperCase().padStart(digits, '0');
