export interface ThemeInfo {
  label: string;
  background: string;
  foreground: string;
  border: string;
  lineNumber: string;
}

export const DEFAULT_THEME = 'notepdf-dark';

// Names these themes had up to 0.23.x. Saved settings may still hold them.
export const RENAMED_THEMES: Record<string, string> = {
  'mdr-dark': 'notepdf-dark',
  'mdr-light': 'notepdf-light',
};

export const THEMES: Record<string, ThemeInfo> = {
  // media/themes/notepdf-dark.css, notepdf-light.css
  'notepdf-dark': {
    label: 'NotePDF Dark',
    background: '#1c212c',
    foreground: '#c8cdda',
    border: '#333947',
    lineNumber: '#9aa0ac',
  },
  'notepdf-light': {
    label: 'NotePDF Light',
    background: '#f6f7f9',
    foreground: '#2b3140',
    border: '#d6dbe1',
    lineNumber: '#667080',
  },
  'dracula': {
    label: 'Dracula',
    background: '#282936',
    foreground: '#e9e9f4',
    border: '#44475a',
    lineNumber: '#6272a4',
  },
  'github': {
    label: 'GitHub Light',
    background: '#ffffff',
    foreground: '#24292e',
    border: '#d0d7de',
    lineNumber: '#8b949e',
  },
  'github-dark': {
    label: 'GitHub Dark',
    background: '#0d1117',
    foreground: '#c9d1d9',
    border: '#30363d',
    lineNumber: '#6e7681',
  },
  'atom-one-light': {
    label: 'Atom One Light',
    background: '#fafafa',
    foreground: '#383a42',
    border: '#d4d4d4',
    lineNumber: '#9d9d9f',
  },
  'atom-one-dark': {
    label: 'Atom One Dark',
    background: '#282c34',
    foreground: '#abb2bf',
    border: '#3e4451',
    lineNumber: '#636d83',
  },
  'monokai': {
    label: 'Monokai',
    background: '#272822',
    foreground: '#dddddd',
    border: '#49483e',
    lineNumber: '#75715e',
  },
  'nord': {
    label: 'Nord',
    background: '#2e3440',
    foreground: '#d8dee9',
    border: '#4c566a',
    lineNumber: '#616e88',
  },
  'vs2015': {
    label: 'Visual Studio Dark',
    background: '#1e1e1e',
    foreground: '#dcdcdc',
    border: '#333333',
    lineNumber: '#5a5a5a',
  },
  // Light, GitHub-print look from nb_convert.py's vertical (A4) mode. Pairs with
  // media/themes/leekh.css (syntax) and leekh.chrome.css (document styling).
  'leekh': {
    label: 'Leekh',
    background: '#f6f8fa',
    foreground: '#24292e',
    border: '#d0d7de',
    lineNumber: '#8b949e',
  },
};

export function resolveTheme(name: string | undefined): { key: string; info: ThemeInfo } {
  const current = name && (RENAMED_THEMES[name] ?? name);
  const key = current && current in THEMES ? current : DEFAULT_THEME;
  return { key, info: THEMES[key] };
}

// Page (document) themes. 'default' is the GitHub look (github-markdown.css +
// styles.css); 'light'/'dark' are the two tones of media/page-themes/document.css;
// 'indigo' restyles the light tone with its own sheet. `background` repeats that
// tone's --np-paper so html2canvas and the PDF assembly can paint the paper color.
export interface PageThemeInfo {
  label: string;
  background: string;
  // document.css tone this theme renders with (defaults to its own key).
  tone?: 'light' | 'dark';
  // Extra sheet in media/page-themes/ loaded after document.css.
  sheet?: string;
}

export const DEFAULT_PAGE_THEME = 'indigo';

export const PAGE_THEMES: Record<string, PageThemeInfo> = {
  default: { label: 'Default (GitHub)', background: '#ffffff' },
  light: { label: 'Light', background: '#ffffff' },
  dark: { label: 'Dark', background: '#15191e' },
  indigo: { label: 'Indigo', background: '#ffffff', tone: 'light', sheet: 'indigo.css' },
};

export function resolvePageTheme(name: string | undefined): { key: string; info: PageThemeInfo } {
  const key = name && name in PAGE_THEMES ? name : DEFAULT_PAGE_THEME;
  return { key, info: PAGE_THEMES[key] };
}
