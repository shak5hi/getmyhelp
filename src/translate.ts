import i18n, { SignInKey } from "./i18n";
import type { AppKey } from "./strings";

export type Lang = "en" | "hi";
export type TKey = AppKey | SignInKey;

/**
 * A translator bound to one language. `locale` is for dates
 * (toLocaleDateString(t.locale, …)): "hi-IN" gives "गुरु, 10 दिस॰".
 */
export type T = ((key: TKey, vars?: Record<string, string | number>) => string) & {
  lang: Lang;
  locale: string;
};

export const toLang = (code: string | null | undefined): Lang => (code?.startsWith("hi") ? "hi" : "en");

export function makeT(lang: Lang): T {
  const t = ((key: TKey, vars?: Record<string, string | number>) =>
    i18n.t(key, { ...vars, locale: lang })) as T;
  t.lang = lang;
  t.locale = lang === "hi" ? "hi-IN" : "en-IN";
  return t;
}

/** For code outside a component, such as a push handler, at the moment it runs. */
export const currentT = (): T => makeT(toLang(i18n.locale));
