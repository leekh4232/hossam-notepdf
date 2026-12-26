// Command line entry: the extension's conversions without VS Code. Pages are
// rendered in headless Chrome (chrome.ts) instead of the webview.
//   node out/cli.js convert a.ipynb b.md
//   node out/cli.js note slides.pdf --password=1234
import * as os from 'os';
import * as path from 'path';
import { promises as fs } from 'fs';
import { Browser, findChrome } from './chrome';
import { Host, isSupported, localDate, producePdf, readSettings } from './convert';
import { addNotesToFile, readSettings as readNoteSettings, SUPPORTED as NOTE_SUPPORTED } from './notefile';
import { Mark, parseMark } from './marks';
import { messageOf } from './messages';
import { savePdf } from './save';
import { splitList } from './settings';
import { RENAMED_THEMES } from './themes';

const USAGE = `Hossam NotePDF command line: the conversions of the VS Code extension, without VS Code.

Usage:
  node cli.js convert <file...> [options]   .ipynb / .md / .html → PDF
  node cli.js note <file...> [options]      add note areas to a .pdf, or to an
                                            .ipynb / .md / .html converted first

Options:
  --password[=<pw>]         encrypt the PDF; without a value, uses notepdf.pdfPassword
  --mark <all|hossam|jussam>  instructor mark in the header (teacher mode)
  --source-password <pw>    password of a protected source PDF (note)
  --set <key>=<value>       override a setting, without the "notepdf." prefix:
                            --set pdfTheme=dark --set note.lineGap=20
  --no-user-settings        do not read VS Code's settings.json files
  --chrome <path>           Chrome, Chromium or Edge executable (or NOTEPDF_CHROME)
  -h, --help                show this help
  -v, --version             show the version

Settings come from VS Code's user settings.json, then the nearest
.vscode/settings.json above the file, then --set. The saved path of each PDF
is printed on stdout; the log goes to stderr. Needs Chrome, Chromium or Edge
(not for "note" on a .pdf).`;

class UsageError extends Error {}

interface Options {
  command: 'convert' | 'note';
  files: string[];
  // undefined: no encryption; '': take notepdf.pdfPassword.
  password?: string;
  mark?: Mark;
  sourcePassword?: string;
  sets: [key: string, value: string][];
  userSettings: boolean;
  chrome?: string;
}

function parseArgs(argv: string[]): Options {
  const [command, ...rest] = argv;
  if (command !== 'convert' && command !== 'note') {
    throw new UsageError(command ? `Unknown command: ${command}` : 'No command given');
  }
  const options: Options = { command, files: [], sets: [], userSettings: true };
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith('--')) {
      options.files.push(path.resolve(arg));
      continue;
    }
    const eq = arg.indexOf('=');
    const name = eq < 0 ? arg : arg.slice(0, eq);
    // "--name=value" or "--name value".
    const value = (): string => {
      const v = eq < 0 ? rest[++i] : arg.slice(eq + 1);
      if (v === undefined) {
        throw new UsageError(`${name} needs a value`);
      }
      return v;
    };
    if (name === '--password') {
      options.password = eq < 0 ? '' : arg.slice(eq + 1);
    } else if (name === '--mark') {
      const v = value();
      options.mark = parseMark(v);
      if (!options.mark) {
        throw new UsageError(`Unknown mark ${v} (use all, hossam or jussam)`);
      }
    } else if (name === '--source-password') {
      options.sourcePassword = value();
    } else if (name === '--set') {
      const pair = value();
      const at = pair.indexOf('=');
      if (at < 1) {
        throw new UsageError(`--set wants key=value, got ${pair}`);
      }
      options.sets.push([pair.slice(0, at), pair.slice(at + 1)]);
    } else if (name === '--no-user-settings') {
      options.userSettings = false;
    } else if (name === '--chrome') {
      options.chrome = value();
    } else {
      throw new UsageError(`Unknown option: ${name}`);
    }
  }
  if (options.files.length === 0) {
    throw new UsageError('No file given');
  }
  const allowed = command === 'convert' ? isSupported : (file: string) => NOTE_SUPPORTED.includes(path.extname(file).toLowerCase());
  const rejected = options.files.filter((file) => !allowed(file));
  if (rejected.length > 0) {
    throw new UsageError(`Not a ${command === 'convert' ? '.ipynb, .md or .html' : '.pdf, .ipynb, .md or .html'} file: ${rejected.join(', ')}`);
  }
  return options;
}

// How package.json declares a setting.
interface Property {
  type: string;
  enum?: string[];
  items?: { enum?: string[] };
  minimum?: number;
  maximum?: number;
}

interface Manifest {
  version: string;
  contributes: { configuration: { properties: Record<string, Property> }[] };
}

// The --set values as the type each setting has: a text stays as typed even when
// it looks like a number. What cannot be right is reported, since nobody else would.
function parseSets(sets: [string, string][], manifest: Manifest, log: (line: string) => void): Record<string, unknown> {
  const properties = Object.assign({}, ...manifest.contributes.configuration.map((c) => c.properties)) as Record<string, Property>;
  const values: Record<string, unknown> = {};
  for (const [key, raw] of sets) {
    const name = `notepdf.${key}`;
    const property = properties[name];
    if (!property) {
      log(`⚠️ --set: unknown setting ${key}, ignored`);
      continue;
    }
    const refuse = (wanted: string) => log(`⚠️ --set: ${raw} is not a value for ${key} (${wanted})`);
    if (property.type === 'array') {
      const list = splitList(raw);
      const allowed = property.items?.enum;
      if (allowed && !list.every((item) => allowed.includes(item))) refuse(allowed.join(', '));
      values[name] = list;
    } else if (property.type === 'number' || property.type === 'integer') {
      const value = raw.trim() === '' ? NaN : Number(raw);
      if (Number.isNaN(value) || value < (property.minimum ?? -Infinity) || value > (property.maximum ?? Infinity)) {
        refuse(`${property.minimum} to ${property.maximum}`);
      }
      values[name] = value;
    } else if (property.type === 'boolean') {
      if (!/^(true|false)$/i.test(raw)) {
        refuse('true or false');
        continue;
      }
      values[name] = raw.toLowerCase() === 'true';
    } else {
      const value = raw.replace(/^"([\s\S]*)"$/, '$1');
      const isAllowed = property.enum?.some((item) => item === value || (key === 'note.paperSize' && item.toLowerCase() === value.toLowerCase()));
      if (property.enum && !isAllowed && !(key === 'codeTheme' && RENAMED_THEMES[value])) refuse(property.enum.join(', '));
      values[name] = value;
    }
  }
  return values;
}

// settings.json allows comments and trailing commas.
function parseJsonc(text: string): Record<string, unknown> {
  let out = '';
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; ) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') {
        j += text[j] === '\\' ? 2 : 1;
      }
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? text.length : end + 2;
    } else {
      if (c === '}' || c === ']') {
        const trimmed = out.trimEnd();
        if (trimmed.endsWith(',')) {
          out = trimmed.slice(0, -1);
        }
      }
      out += c;
      i++;
    }
  }
  const parsed: unknown = JSON.parse(out);
  return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
}

async function readSettingsFile(file: string, log: (line: string) => void): Promise<Record<string, unknown>> {
  let text: string;
  try {
    text = await fs.readFile(file, 'utf-8');
  } catch {
    return {}; // no such file
  }
  try {
    return parseJsonc(text);
  } catch (error) {
    log(`⚠️ Settings not read (${file}): ${messageOf(error)}`);
    return {};
  }
}

function userSettingsPath(): string {
  const home = os.homedir();
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'Code', 'User', 'settings.json');
  }
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA ?? path.join(home, 'AppData', 'Roaming'), 'Code', 'User', 'settings.json');
  }
  return path.join(process.env.XDG_CONFIG_HOME ?? path.join(home, '.config'), 'Code', 'User', 'settings.json');
}

async function workspaceSettingsPath(filePath: string): Promise<string | undefined> {
  for (let dir = path.dirname(filePath); ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, '.vscode', 'settings.json');
    if (await fs.access(candidate).then(() => true, () => false)) {
      return candidate;
    }
    if (dir === path.dirname(dir)) {
      return undefined;
    }
  }
}

// The notepdf.* values that apply to one file, as VS Code would resolve them.
async function loadConfig(filePath: string, options: Options, overrides: Record<string, unknown>, log: (line: string) => void) {
  const workspace = options.userSettings ? await workspaceSettingsPath(filePath) : undefined;
  const values: Record<string, unknown> = {
    ...(options.userSettings ? await readSettingsFile(userSettingsPath(), log) : {}),
    ...(workspace ? await readSettingsFile(workspace, log) : {}),
    ...overrides,
  };
  return {
    get<T>(key: string, defaultValue: T): T {
      const value = values[`notepdf.${key}`];
      return value === undefined ? defaultValue : (value as T);
    },
  };
}

async function main(argv: string[]): Promise<number> {
  if (argv.length === 0 || argv.includes('-h') || argv.includes('--help')) {
    console.log(USAGE);
    return 0;
  }
  const manifest = JSON.parse(await fs.readFile(path.join(__dirname, '..', 'package.json'), 'utf-8')) as Manifest;
  if (argv.includes('-v') || argv.includes('--version')) {
    console.log(manifest.version);
    return 0;
  }
  const options = parseArgs(argv);
  const log = (line: string) => console.error(line);
  const mediaDir = path.join(__dirname, '..', 'media');
  const overrides = parseSets(options.sets, manifest, log);

  // Started on first use: "note" on a .pdf never needs the browser.
  let browser: Browser | undefined;
  const host: Host = {
    mediaDir,
    log,
    capture: async (params, onProgress) => {
      if (browser && !browser.alive) {
        await browser.close();
        browser = undefined;
      }
      browser ??= await Browser.launch(findChrome(options.chrome));
      return browser.capture(mediaDir, params, onProgress);
    },
  };

  // The exit handler of the browser (chrome.ts) removes its files.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.once(signal, () => process.exit(1));
  }

  let failed = 0;
  try {
    for (const filePath of options.files) {
      const fileName = path.basename(filePath);
      try {
        const config = await loadConfig(filePath, options, overrides, log);
        const password = options.password === '' ? String(config.get<string | number>('pdfPassword', '')) : options.password;
        if (options.password === '' && !password) {
          throw new Error('--password without a value needs notepdf.pdfPassword; pass --password=<pw>');
        }
        const settings = readSettings(config);
        const baseName = fileName.replace(/\.(ipynb|md|html)$/i, '');
        const vars = { file: baseName, name: baseName, date: localDate() };

        if (options.command === 'convert') {
          log(`📝 Converting: ${fileName} → PDF`);
          const { buffer, pages, warnings } = await producePdf(host, filePath, settings, vars, password, options.mark, () => undefined);
          const outputPath = await savePdf(filePath, settings, vars, buffer);
          log(`✅ Saved: ${outputPath} (${pages} page${pages === 1 ? '' : 's'}${password ? ', password protected' : ''})`);
          if (warnings > 0) {
            log(`⚠️ ${warnings} warning${warnings === 1 ? '' : 's'}, see above`);
          }
          console.log(outputPath);
        } else {
          log(`📝 ${fileName} → note PDF`);
          const { outputPath } = await addNotesToFile(
            {
              mediaDir,
              log,
              // Without its own header and footer: the note layout draws them.
              convert: async (source, onProgress) =>
                (await producePdf(host, source, { ...settings, headerText: '', footerText: '' }, vars, undefined, undefined, onProgress)).buffer,
              sourcePassword: async (name) => {
                if (options.sourcePassword === undefined) {
                  throw new Error(`"${name}" is password protected; pass --source-password <pw>`);
                }
                return options.sourcePassword;
              },
              isCancelled: () => false,
            },
            filePath,
            password,
            options.mark,
            readNoteSettings(config),
            () => undefined
          );
          console.log(outputPath);
        }
      } catch (error) {
        failed++;
        log(`❌ ${fileName}: ${messageOf(error)}`);
      }
    }
  } finally {
    await browser?.close();
  }
  return failed > 0 ? 1 : 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    console.error(error instanceof UsageError ? `${error.message}\n\n${USAGE}` : `❌ ${messageOf(error)}`);
    process.exitCode = error instanceof UsageError ? 2 : 1;
  }
);
