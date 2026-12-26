import { promises as fs } from 'fs';
import type { FileHandle } from 'fs/promises';
import * as path from 'path';
import { expandPlaceholders } from './convert';

// Saves the PDF of a document as its settings say and returns the path. Never
// overwrites: an existing "name.pdf" yields "name (1).pdf", then "(2)"…
export async function savePdf(
  sourcePath: string,
  settings: { outputDirectory: string; outputFileName: string },
  vars: Record<string, string>,
  bytes: Uint8Array
): Promise<string> {
  const dir = path.resolve(path.dirname(sourcePath), settings.outputDirectory);
  const name = fileNameOf((expandPlaceholders(settings.outputFileName, vars) || vars.name).replace(/\.pdf$/i, ''));
  await fs.mkdir(dir, { recursive: true });
  for (let n = 0; ; n++) {
    const file = path.join(dir, n === 0 ? `${name}.pdf` : `${name} (${n}).pdf`);
    let handle: FileHandle;
    try {
      // "wx" takes the name and fails when it exists, so two conversions at once
      // never write the same file.
      handle = await fs.open(file, 'wx');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        continue;
      }
      throw error;
    }
    try {
      await handle.writeFile(bytes);
      await handle.close();
      return file;
    } catch (error) {
      // A full disk: do not leave half a PDF under the name of a whole one.
      await handle.close().catch(() => undefined);
      await fs.rm(file, { force: true });
      throw error;
    }
  }
}

// The name must stay in its folder and be one the system accepts.
export function fileNameOf(name: string, platform: string = process.platform): string {
  if (platform !== 'win32') {
    return name.replace(/\//g, '_');
  }
  // eslint-disable-next-line no-control-regex
  const clean = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? `_${clean}` : clean;
}
