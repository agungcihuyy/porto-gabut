import { createContext, useContext, useEffect, useState } from "react";
import { TRANSLATIONS } from "../data/translations.js";

const LanguageContext = createContext(null);
const STORAGE_KEY = "agung-pandu-lang";

function getSavedLang() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "id" || saved === "en") return saved;
  } catch {
    /* localStorage tidak tersedia → pakai default Bahasa Indonesia */
  }
  return "id";
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(getSavedLang);

  useEffect(() => {
    document.documentElement.setAttribute("lang", lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* penyimpanan penuh / diblokir — bahasa tetap berlaku di sesi ini */
    }
  }, [lang]);

  const toggleLang = () => {
    setLang((prev) => (prev === "id" ? "en" : "id"));
  };

  const t = TRANSLATIONS[lang] || TRANSLATIONS.id;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
