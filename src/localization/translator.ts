import fs from "node:fs";
import path from "node:path";
import type { Locale, LocalizedText } from "@/core/learning/types";

export const SUPPORTED_LOCALES: Locale[] = ["en", "id"];

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "id";
}

export function normalizeLocale(value: string | null | undefined): Locale {
  return isLocale(value) ? value : "en";
}

export function pickLocalized(
  text: LocalizedText | string | undefined,
  locale: Locale,
): string {
  if (!text) return "";
  if (typeof text === "string") return text;
  return text[locale] ?? text.en ?? text.id ?? "";
}

export function formatTemplate(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const val = vars[key];
    return val !== undefined ? String(val) : `{${key}}`;
  });
}

type LocaleDict = Record<string, unknown>;
const bundleCache = new Map<Locale, Record<string, LocaleDict>>();

export function loadLocaleBundle(locale: Locale): Record<string, LocaleDict> {
  const cached = bundleCache.get(locale);
  if (cached) return cached;

  const dir = path.join(process.cwd(), "locales", locale);
  const bundle: Record<string, LocaleDict> = {};
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith(".json")) continue;
      const ns = file.replace(/\.json$/, "");
      bundle[ns] = JSON.parse(
        fs.readFileSync(path.join(dir, file), "utf8"),
      ) as LocaleDict;
    }
  }
  bundleCache.set(locale, bundle);
  return bundle;
}

function getNested(obj: unknown, keyPath: string[]): unknown {
  let curr: unknown = obj;
  for (const part of keyPath) {
    if (curr && typeof curr === "object" && part in curr) {
      curr = (curr as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return curr;
}

export interface Translator {
  locale: Locale;
  t(key: string, vars?: Record<string, string | number>): string;
  plural(key: string, count: number, vars?: Record<string, string | number>): string;
}

export function createTranslator(locale: Locale): Translator {
  const primary = loadLocaleBundle(locale);
  const fallback = locale === "en" ? primary : loadLocaleBundle("en");

  function resolve(key: string): unknown {
    const [ns, ...rest] = key.split(".");
    if (!ns || rest.length === 0) return undefined;
    const fromPrimary = getNested(primary[ns], rest);
    if (fromPrimary !== undefined) return fromPrimary;
    return getNested(fallback[ns], rest);
  }

  return {
    locale,
    t(key: string, vars?: Record<string, string | number>): string {
      const val = resolve(key);
      if (typeof val === "string") return formatTemplate(val, vars);
      return key;
    },
    plural(
      key: string,
      count: number,
      vars?: Record<string, string | number>,
    ): string {
      const val = resolve(key);
      if (val && typeof val === "object") {
        const obj = val as Record<string, string>;
        const form = count === 1 && obj.one ? obj.one : (obj.other ?? obj.one ?? key);
        return formatTemplate(form, { count, ...vars });
      }
      if (typeof val === "string") {
        return formatTemplate(val, { count, ...vars });
      }
      return key;
    },
  };
}
