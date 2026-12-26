// Comments and form values of a source PDF live beside the page's content, and
// only the content reaches the note page. So their pictures are drawn into it.
import { PDFArray, PDFBool, PDFDict, PDFDocument, PDFName, PDFNumber, PDFPage, PDFRef, PDFStream, concatTransformationMatrix, drawObject, popGraphicsState, pushGraphicsState } from '@cantoo/pdf-lib';
import fontkit from '@cantoo/fontkit';

const HIDDEN = 1 << 1;
const NO_VIEW = 1 << 5;

export interface Leftover {
  links: number;
  comments: number; // without a picture of their own
}

// Draws the annotations of one page into its content.
export function drawAnnotations(page: PDFPage): Leftover {
  const leftover: Leftover = { links: 0, comments: 0 };
  const annots = page.node.Annots();
  for (let i = 0; annots && i < annots.size(); i++) {
    const annot = annots.lookup(i);
    const subtype = annot instanceof PDFDict ? annot.lookupMaybe(PDFName.of('Subtype'), PDFName)?.decodeText() : undefined;
    if (!(annot instanceof PDFDict) || subtype === 'Popup') {
      continue;
    }
    if (subtype === 'Link') {
      leftover.links++;
      continue;
    }
    const flags = annot.lookupMaybe(PDFName.of('F'), PDFNumber)?.asNumber() ?? 0;
    const rect = numbers(annot, 'Rect', 4);
    if (flags & (HIDDEN | NO_VIEW) || !rect) {
      continue;
    }
    const normal = annot.lookupMaybe(PDFName.of('AP'), PDFDict)?.lookup(PDFName.of('N'));
    if (!(normal instanceof PDFStream || normal instanceof PDFDict)) {
      // A field without a picture is an empty one (see drawFieldValues).
      leftover.comments += subtype === 'Widget' ? 0 : 1;
      continue;
    }
    // A check box has one picture per state.
    const state = annot.lookupMaybe(PDFName.of('AS'), PDFName);
    const picture = normal instanceof PDFStream ? normal : state && normal.lookup(state);
    if (picture instanceof PDFStream) {
      drawPicture(page, picture, rect);
    }
  }
  return leftover;
}

// Places the picture as a viewer does: its box, turned by its own matrix, is
// stretched over the annotation's rectangle (ISO 32000, 12.5.5).
function drawPicture(page: PDFPage, picture: PDFStream, rect: number[]): void {
  const box = numbers(picture.dict, 'BBox', 4);
  if (!box) {
    return;
  }
  const [a, b, c, d, e, f] = numbers(picture.dict, 'Matrix', 6) ?? [1, 0, 0, 1, 0, 0];
  const corners = [0, 2].flatMap((x) => [1, 3].map((y) => [a * box[x] + c * box[y] + e, b * box[x] + d * box[y] + f]));
  const [xs, ys] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
  const [left, bottom, width, height] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  if (width === 0 || height === 0) {
    return;
  }
  const [x, y] = [Math.min(rect[0], rect[2]), Math.min(rect[1], rect[3])];
  const [sx, sy] = [Math.abs(rect[2] - rect[0]) / width, Math.abs(rect[3] - rect[1]) / height];
  picture.dict.set(PDFName.of('Type'), PDFName.of('XObject'));
  picture.dict.set(PDFName.of('Subtype'), PDFName.of('Form'));
  const { context } = page.doc;
  page.node.normalize();
  const name = page.node.newXObject('Annot', context.getObjectRef(picture) ?? context.register(picture));
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(sx, 0, 0, sy, x - left * sx, y - bottom * sy), drawObject(name), popGraphicsState());
}

function numbers(dict: PDFDict, key: string, count: number): number[] | undefined {
  const array = dict.lookup(PDFName.of(key));
  if (!(array instanceof PDFArray) || array.size() !== count) {
    return undefined;
  }
  const values = Array.from({ length: count }, (_, i) => array.lookup(i));
  return values.every((value): value is PDFNumber => value instanceof PDFNumber) ? values.map((value) => value.asNumber()) : undefined;
}

// Some programs save the value of a form field without its picture and leave
// drawing it to the viewer.
export async function drawFieldValues(doc: PDFDocument, fontBytes: Uint8Array): Promise<void> {
  const acroForm = doc.catalog.lookup(PDFName.of('AcroForm'));
  if (!(acroForm instanceof PDFDict)) {
    return;
  }
  const redrawAll = acroForm.lookup(PDFName.of('NeedAppearances')) === PDFBool.True;
  const fields = doc.getForm().getFields().filter((field) => redrawAll || field.needsAppearancesUpdate());
  if (fields.length === 0) {
    return;
  }
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fontBytes, { subset: true });
  for (const field of fields) {
    try {
      field.defaultUpdateAppearances(font);
    } catch {
      // A damaged field keeps the picture it has.
    }
  }
  await doc.flush();
}

export function hasBookmarks(doc: PDFDocument): boolean {
  const outlines = doc.catalog.lookup(PDFName.of('Outlines'));
  return outlines instanceof PDFDict && outlines.get(PDFName.of('First')) instanceof PDFRef;
}
