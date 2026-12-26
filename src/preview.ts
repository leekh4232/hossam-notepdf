// Markdown preview in the PDF's page and code theme. Renders the open document
// (unsaved edits included) with the same pipeline as the PDF, as one continuous
// column, and follows edits, changes made to the file outside VS Code and
// setting changes. The same view also opens as a custom editor for .md files
// ("Open With…"), so it can be made the default editor for Markdown.
import * as vscode from 'vscode';
import * as path from 'path';
import { promises as fs } from 'fs';
import { buildDocumentHtml, buildPreviewHtml, localDate, PreviewActionGroup, PreviewLabels, readSettings } from './convert';
import { requireTrust } from './trust';

const COMMAND = 'ipynb-pdf-converter.previewMarkdown';
const SET_DEFAULT_COMMAND = 'ipynb-pdf-converter.setDefaultMarkdownViewer';
const VIEW_TYPE = 'notepdf.markdownViewer'; // the custom editor
const PANEL_TYPE = 'notepdfPreview'; // the command's tab
const RENDER_DELAY_MS = 300;
// How often an open preview checks the file for changes made outside VS Code.
const POLL_MS = 500;
// The zoom last chosen in a preview ('fit' or a scale), kept across sessions.
const ZOOM_KEY = 'previewZoom';

// Open views by file: the command's tab (one per file; running the command
// again reveals it) and any number of Hossam NotePDF editors.
const panels = new Map<string, Set<vscode.WebviewPanel>>();
const timers = new Map<string, NodeJS.Timeout>();

export function registerPreview(context: vscode.ExtensionContext, log: (line: string) => void): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(COMMAND, (arg?: unknown) => {
      if (!requireTrust()) {
        return;
      }
      const uri = arg instanceof vscode.Uri ? arg : vscode.window.activeTextEditor?.document.uri;
      if (!uri || path.extname(uri.fsPath).toLowerCase() !== '.md') {
        vscode.window.showErrorMessage(vscode.l10n.t('Please select a .md file'));
        return;
      }
      openPreview(context, uri.fsPath, log);
    }),
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, {
      resolveCustomTextEditor: async (document, panel) => {
        if (vscode.workspace.isTrusted) {
          attach(context, document.uri.fsPath, panel, log);
          return;
        }
        // An untrusted folder gets the text editor even when this is the default.
        await vscode.commands.executeCommand('vscode.openWith', document.uri, 'default', panel.viewColumn);
        panel.dispose();
      },
    }),
    vscode.commands.registerCommand(SET_DEFAULT_COMMAND, async () => {
      const config = vscode.workspace.getConfiguration('workbench');
      const associations = config.inspect<Record<string, string>>('editorAssociations')?.globalValue ?? {};
      await config.update('editorAssociations', { ...associations, '*.md': VIEW_TYPE }, vscode.ConfigurationTarget.Global);
      vscode.window.showInformationMessage(vscode.l10n.t('Hossam NotePDF now opens .md files. To undo, remove "*.md" from the workbench.editorAssociations setting.'));
    }),
    vscode.workspace.onDidChangeTextDocument((event) => schedule(context, event.document.uri.fsPath, log)),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('notepdf')) {
        panels.forEach((_, filePath) => schedule(context, filePath, log));
      }
    })
  );
}

function openPreview(context: vscode.ExtensionContext, filePath: string, log: (line: string) => void): void {
  const existing = [...(panels.get(filePath) ?? [])].find((p) => p.viewType === PANEL_TYPE);
  if (existing) {
    existing.reveal(undefined, false);
    return;
  }
  const mediaRoot = vscode.Uri.joinPath(context.extensionUri, 'media');
  const panel = vscode.window.createWebviewPanel(
    PANEL_TYPE,
    `Preview ${path.basename(filePath)}`,
    // A tab in the current editor group, not a split.
    { viewColumn: vscode.ViewColumn.Active, preserveFocus: false }
  );
  panel.iconPath = vscode.Uri.joinPath(mediaRoot, 'icon.png');
  attach(context, filePath, panel, log);
}

// Renders the file into the panel and keeps it current until the panel closes.
function attach(context: vscode.ExtensionContext, filePath: string, panel: vscode.WebviewPanel, log: (line: string) => void): void {
  panel.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')] };
  const open = panels.get(filePath) ?? new Set<vscode.WebviewPanel>();
  panels.set(filePath, open.add(panel));
  panel.webview.onDidReceiveMessage((msg) => {
    if (msg?.type === 'run' && actionGroups(true).some((g) => g.actions.some((a) => a.command === msg.command))) {
      void runOnDocument(filePath, msg.command);
    } else if (msg?.type === 'reveal' && typeof msg.start === 'number' && typeof msg.end === 'number') {
      void revealSource(filePath, msg, panel.viewColumn);
    } else if (msg?.type === 'zoom' && isZoom(msg.zoom)) {
      void context.globalState.update(ZOOM_KEY, msg.zoom);
    }
  });
  // Changes made outside VS Code. VS Code's file watcher misses some (saves
  // that replace the file, cloud folders such as Dropbox) and an editor in a
  // background tab reloads only when shown, so the file's time and size are
  // polled instead.
  let stamp = '';
  const check = async (): Promise<void> => {
    try {
      const stat = await fs.stat(filePath);
      const next = `${stat.mtimeMs}:${stat.size}`;
      if (stamp && next !== stamp) {
        schedule(context, filePath, log);
      }
      stamp = next;
    } catch {
      // Missing for a moment while an editor replaces it; the next poll sees it.
    }
  };
  void check();
  const poll = setInterval(() => void check(), POLL_MS);
  panel.onDidDispose(() => {
    clearInterval(poll);
    open.delete(panel);
    if (open.size === 0) {
      panels.delete(filePath);
      clearTimeout(timers.get(filePath));
      timers.delete(filePath);
    }
  });
  void render(context, filePath, panel, log);
}

function schedule(context: vscode.ExtensionContext, filePath: string, log: (line: string) => void): void {
  if (!panels.has(filePath)) {
    return;
  }
  clearTimeout(timers.get(filePath));
  timers.set(
    filePath,
    setTimeout(() => {
      timers.delete(filePath);
      panels.get(filePath)?.forEach((panel) => void render(context, filePath, panel, log));
    }, RENDER_DELAY_MS)
  );
}

async function render(context: vscode.ExtensionContext, filePath: string, panel: vscode.WebviewPanel, log: (line: string) => void): Promise<void> {
  try {
    // Unsaved edits from the editor, otherwise the file on disk.
    const raw = await currentText(filePath);
    const settings = readSettings(vscode.workspace.getConfiguration('notepdf'));
    const name = path.basename(filePath).replace(/\.md$/i, '');
    const vars = { file: name, name, date: localDate() };
    const body = await buildDocumentHtml(filePath, raw, settings, vars, (warning) => log(`⚠️ Preview: ${warning}`), true);
    const html = await buildPreviewHtml(context.asAbsolutePath('media'), body, settings, panel.webview.cspSource, labels(), actionGroups(settings.teacherMode), savedZoom(context));
    // The panel may have closed while rendering.
    if (panels.get(filePath)?.has(panel)) {
      panel.webview.html = html;
    }
  } catch (error) {
    log(`❌ Preview: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Unsaved edits come from the editor. Otherwise the file is read from disk: an
// open editor may not have reloaded a change made outside VS Code yet.
async function currentText(filePath: string): Promise<string> {
  const open = vscode.workspace.textDocuments.find((doc) => doc.uri.fsPath === filePath);
  return open?.isDirty ? open.getText() : fs.readFile(filePath, 'utf-8');
}

interface RevealRequest {
  start: number; // first and last source line of the clicked block, 0-based
  end: number;
  line?: number | null; // the exact line, when the preview knows it (code blocks)
  text?: string; // first line of the clicked item's text
  word?: string; // the word the double click selected
}

// Opens the file in the preview's editor group with the cursor on the double
// clicked spot: the line whose letters match the clicked item's text, then the
// first line from there holding the clicked word, which is selected.
async function revealSource(filePath: string, request: RevealRequest, column: vscode.ViewColumn | undefined): Promise<void> {
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
  const last = doc.lineCount - 1;
  const clamp = (n: number) => Math.max(0, Math.min(last, Math.floor(n)));
  const start = clamp(request.start);
  const end = Math.max(start, clamp(request.end));
  let line = typeof request.line === 'number' ? clamp(request.line) : start;
  if (typeof request.line !== 'number') {
    // Letters and digits only, so Markdown marks (**, -, |, #) do not matter.
    const letters = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
    const want = letters(request.text ?? '').slice(0, 20);
    if (want) {
      for (let i = start; i <= end; i++) {
        const have = letters(doc.lineAt(i).text);
        if (have && (have.includes(want) || want.startsWith(have.slice(0, 20)))) {
          line = i;
          break;
        }
      }
    }
  }
  const word = (request.word ?? '').split('\n')[0];
  let column0 = -1;
  if (word) {
    for (let i = line; i <= end && column0 < 0; i++) {
      column0 = doc.lineAt(i).text.indexOf(word);
      if (column0 >= 0) {
        line = i;
      }
    }
  }
  const text = doc.lineAt(line);
  const from = new vscode.Position(line, column0 >= 0 ? column0 : text.firstNonWhitespaceCharacterIndex);
  const to = column0 >= 0 ? from.translate(0, word.length) : from;
  const editor = await vscode.window.showTextDocument(doc, { viewColumn: column ?? vscode.ViewColumn.Active, selection: new vscode.Selection(from, to) });
  editor.revealRange(new vscode.Range(from, to), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
}

function isZoom(value: unknown): value is string {
  return value === 'fit' || (typeof value === 'string' && Number(value) >= 0.1 && Number(value) <= 5);
}

function savedZoom(context: vscode.ExtensionContext): string {
  const value = context.globalState.get<string>(ZOOM_KEY);
  return isZoom(value) ? value : 'fit';
}

function labels(): PreviewLabels {
  return {
    zoomOut: vscode.l10n.t('Zoom out'),
    zoomIn: vscode.l10n.t('Zoom in'),
    fitWidth: vscode.l10n.t('Fit width'),
    outline: vscode.l10n.t('Outline'),
    noHeadings: vscode.l10n.t('No headings'),
  };
}

// The conversions of the right-click menus, as toolbar buttons. The teacher
// ones follow notepdf.teacherMode, as in the menus.
function actionGroups(teacherMode: boolean): PreviewActionGroup[] {
  const plain = vscode.l10n.t('Plain');
  const password = vscode.l10n.t('Password');
  const teacher = vscode.l10n.t('Teacher');
  const teacherPassword = vscode.l10n.t('Teacher + Password');
  const group = (label: string, prefix: string, titles: string[]): PreviewActionGroup => ({
    label,
    actions: [
      { command: prefix, label: plain, title: titles[0] },
      { command: `${prefix}WithPassword`, label: password, title: titles[1] },
      ...(teacherMode
        ? [
            { command: `${prefix}Teacher`, label: teacher, title: titles[2] },
            { command: `${prefix}TeacherWithPassword`, label: teacherPassword, title: titles[3] },
          ]
        : []),
    ],
  });
  return [
    group(vscode.l10n.t('PDF'), 'ipynb-pdf-converter.convertToPdf', [
      vscode.l10n.t('Convert to PDF'),
      vscode.l10n.t('Convert to PDF (with Password)'),
      vscode.l10n.t('Convert to PDF (Teacher)'),
      vscode.l10n.t('Convert to PDF (Teacher, with Password)'),
    ]),
    group(vscode.l10n.t('Note Area'), 'ipynb-pdf-converter.addNotes', [
      vscode.l10n.t('Add Note Area (PDF)'),
      vscode.l10n.t('Add Note Area (PDF, with Password)'),
      vscode.l10n.t('Add Note Area (Teacher)'),
      vscode.l10n.t('Add Note Area (Teacher, with Password)'),
    ]),
  ];
}

// Runs the same command as the right-click menu on the file, so the result
// lands where that command puts it (next to the source unless
// notepdf.outputDirectory is set). The commands read the file from disk, so
// unsaved edits are saved first.
async function runOnDocument(filePath: string, command: string): Promise<void> {
  const open = vscode.workspace.textDocuments.find((doc) => doc.uri.fsPath === filePath);
  if (open?.isDirty && !(await open.save())) {
    return;
  }
  await vscode.commands.executeCommand(command, vscode.Uri.file(filePath));
}
