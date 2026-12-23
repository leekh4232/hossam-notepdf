import { TITLE_MAX } from './github';

export interface ViewText {
  language: string;
  heading: string;
  notice: string;
  title: string;
  titleHint: string;
  body: string;
  bodyHint: string;
  about: string;
  signIn: string;
  copyCode: string;
  openBrowser: string;
  signOut: string;
  send: string;
}

// A piece of a status line; with href it is a link.
export interface Part {
  text: string;
  href?: string;
}

// Everything the page shows apart from the two text fields.
export interface ViewState {
  busy: boolean;
  code: string; // empty unless waiting for the browser sign-in
  status: Part[];
  account: string;
  accountHint: string;
  signedIn: boolean;
  closeLabel: string;
  canClose: boolean;
}

export type HostMessage = { type: 'state'; state: ViewState } | { type: 'text'; title: string; body: string };

export type ViewMessage =
  | { type: 'edit'; title: string; body: string }
  | { type: 'ready' | 'send' | 'close' | 'signOut' | 'copyCode' | 'openBrowser' };

const escapeHtml = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function viewHtml(text: ViewText, nonce: string): string {
  const e = Object.fromEntries(Object.entries(text).map(([key, value]) => [key, escapeHtml(value)])) as unknown as ViewText;
  return `<!DOCTYPE html>
<html lang="${e.language}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e.heading}</title>
<style nonce="${nonce}">
  body { max-width: 640px; margin: 0 auto; padding: 20px; font: var(--vscode-font-size) var(--vscode-font-family); color: var(--vscode-foreground); }
  h1 { font-size: 1.5em; font-weight: 600; margin: 0 0 12px; }
  label { display: block; font-weight: 600; margin: 16px 0 6px; }
  input, textarea { box-sizing: border-box; width: 100%; padding: 6px 8px; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); }
  textarea { min-height: 220px; resize: vertical; }
  :focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
  ::placeholder { color: var(--vscode-input-placeholderForeground); }
  a { color: var(--vscode-textLink-foreground); }
  button { padding: 5px 14px; font: inherit; cursor: pointer; color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); border: 1px solid var(--vscode-button-border, transparent); }
  button:hover { background: var(--vscode-button-secondaryHoverBackground); }
  button.primary { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button.primary:hover { background: var(--vscode-button-hoverBackground); }
  button:disabled { opacity: .5; cursor: default; }
  .muted { color: var(--vscode-descriptionForeground); }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .space { flex: 1; }
  #login { margin: 16px 0; padding: 12px 14px; border: 1px solid var(--vscode-panel-border); }
  #login p { margin: 0 0 10px; }
  #code { font: 600 1.5em var(--vscode-editor-font-family); user-select: text; }
  #status { min-height: 1.5em; line-height: 1.5; white-space: pre-line; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<h1>${e.heading}</h1>
<p>${e.notice}</p>
<label for="title">${e.title}</label>
<input id="title" maxlength="${TITLE_MAX}" placeholder="${e.titleHint}" required>
<label for="body">${e.body}</label>
<textarea id="body" placeholder="${e.bodyHint}"></textarea>
<p class="muted">${e.about}</p>
<div id="login" hidden>
  <p>${e.signIn}</p>
  <div class="row">
    <span id="code"></span><span class="space"></span>
    <button data-send="copyCode">${e.copyCode}</button>
    <button data-send="openBrowser">${e.openBrowser}</button>
  </div>
</div>
<p id="status" role="status"></p>
<div class="row">
  <span id="account" class="muted"></span>
  <button id="signOut" data-send="signOut" hidden>${e.signOut}</button>
  <span class="space"></span>
  <button id="close" data-send="close"></button>
  <button id="send" data-send="send" class="primary" disabled>${e.send}</button>
</div>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const $ = (id) => document.getElementById(id);
  const title = $('title'), body = $('body');
  let busy = false;

  function sync() {
    title.readOnly = body.readOnly = busy;
    $('signOut').disabled = busy;
    $('send').disabled = busy || !title.value.trim();
  }
  function render(state) {
    busy = state.busy;
    $('login').hidden = !state.code;
    $('code').textContent = state.code;
    $('status').replaceChildren(...state.status.map(({ text, href }) => {
      if (!href) return text;
      const link = document.createElement('a');
      link.href = href;
      link.textContent = text;
      return link;
    }));
    $('account').textContent = state.account;
    $('account').title = state.accountHint;
    $('signOut').hidden = !state.signedIn;
    $('close').textContent = state.closeLabel;
    $('close').disabled = !state.canClose;
    sync();
  }

  for (const field of [title, body]) {
    field.addEventListener('input', () => {
      vscode.postMessage({ type: 'edit', title: title.value, body: body.value });
      sync();
    });
  }
  for (const button of document.querySelectorAll('[data-send]')) {
    button.addEventListener('click', () => {
      if (button.id === 'send') {
        // Locked at once: an edit after this click would not be part of what is sent.
        busy = true;
        sync();
      }
      vscode.postMessage({ type: button.dataset.send });
    });
  }
  window.addEventListener('message', ({ data }) => {
    if (data.type === 'text') {
      title.value = data.title;
      body.value = data.body;
      sync();
    } else {
      render(data.state);
    }
  });
  vscode.postMessage({ type: 'ready' });
</script>
</body>
</html>`;
}
