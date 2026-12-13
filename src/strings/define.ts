/**
 * One screen's strings in both languages. The Hindi table must have every key
 * the English one has, so a missing translation is a type error, not English
 * text turning up on a Hindi screen.
 *
 * Placeholders use i18n-js syntax: "%{name}".
 */
export function strings<E extends Record<string, string>>(en: E, hi: { [K in keyof E]: string }) {
  return { en, hi };
}
