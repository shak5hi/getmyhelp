import { useMemo } from "react";
import { useLanguage } from "./LanguageContext";
import { makeT, toLang, type T } from "./translate";

export type { Lang, T, TKey } from "./translate";
export { currentT, makeT } from "./translate";

/**
 * The translator for the chosen language. Every component that shows text calls
 * this itself, and passes `t` to any helper that builds text. A new `t` on each
 * language change is what tells React (and the React Compiler's caches) to
 * redraw: a helper calling i18n.t() on its own would keep the old language.
 */
export function useT(): T {
  const { language } = useLanguage();
  return useMemo(() => makeT(toLang(language)), [language]);
}
