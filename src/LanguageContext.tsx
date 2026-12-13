import { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "./i18n";

/**
 * The app's language: the one picked on the welcome screen, and changed later
 * from Account. Saved under "LANGUAGE", so it carries across sign-in and
 * restarts. Everything that shows text reads it through useT().
 */

type LanguageContextType = {
  language: string;
  setLanguage: (lang: string) => Promise<void>;
};

export const LANGUAGE_KEY = "LANGUAGE";

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: async () => {},
});

const normalise = (lang: string | null | undefined) => (lang === "hi" ? "hi" : "en");

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Start from i18n's guess (the phone's language) so a Hindi phone doesn't
  // flash English while the saved choice loads.
  const [language, setLanguageState] = useState(normalise(i18n.locale));

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_KEY)
      .then((saved) => {
        if (!saved) return;
        const lang = normalise(saved);
        i18n.locale = lang;
        setLanguageState(lang);
      })
      .catch(() => {});
  }, []);

  const setLanguage = async (lang: string) => {
    const next = normalise(lang);
    i18n.locale = next;
    setLanguageState(next);
    await AsyncStorage.setItem(LANGUAGE_KEY, next).catch(() => {});
  };

  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
