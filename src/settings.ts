// Reads settings.json values that may be missing, misspelt or of another type.
export interface ConfigLike {
  get<T>(key: string, defaultValue: T): T;
}

// keyOf: the name under "notepdf." of a field of the settings object.
export function settingsReader<S extends object>(config: ConfigLike, defaults: S, keyOf: (key: keyof S) => string = String) {
  const read = (key: keyof S): unknown => config.get<unknown>(keyOf(key), defaults[key]);
  const str = (key: keyof S): string => {
    const value = read(key);
    // A number is a text without its quotes: a password or a title such as 2026.
    return typeof value === 'string' || typeof value === 'number' ? String(value) : String(defaults[key]);
  };
  return {
    str,
    bool: (key: keyof S): boolean => Boolean(read(key)),
    num: (key: keyof S, min: number, max: number): number => {
      const value = Number(read(key));
      return Math.max(min, Math.min(max, Number.isFinite(value) ? value : (defaults[key] as number)));
    },
    list: (key: keyof S): string[] => {
      const value = read(key);
      return Array.isArray(value) ? value.map(String).filter(Boolean) : typeof value === 'string' ? splitList(value) : [];
    },
    pick: <T extends string>(key: keyof S, allowed: readonly T[]): T => {
      const value = str(key);
      return (allowed as readonly string[]).includes(value) ? (value as T) : (defaults[key] as T);
    },
  };
}

// 'a, b', '[a,b]' and '["a","b"]' (PowerShell takes the quotes away) are the same list.
export function splitList(text: string): string[] {
  return text
    .trim()
    .replace(/^\[([\s\S]*)\]$/, '$1')
    .split(',')
    .map((part) => part.trim().replace(/^(["'])([\s\S]*)\1$/, '$2'))
    .filter(Boolean);
}
