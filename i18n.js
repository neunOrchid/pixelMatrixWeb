const STORAGE_KEY = "neun_lang";

export async function loadLocale(lang) {
  const safe = lang === "en" ? "en" : "zh-CN";
  try {
    const res = await fetch(`./locales/${safe}.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { lang: safe, dict: await res.json() };
  } catch (err) {
    console.warn("[i18n] fallback to default:", err);
    return {
      lang: safe,
      dict: {
        title: "neunOrchid",
        hero: "Fallback Copy",
        stage_dark: "Dark Phase",
        stage_logic: "Logic Phase",
        btn_lang: safe === "en" ? "中文" : "EN"
      }
    };
  }
}

export function applyDict(dict) {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) el.textContent = dict[key];
  });
}

export function getSavedLang() {
  return localStorage.getItem(STORAGE_KEY) || "zh-CN";
}

export function saveLang(lang) {
  localStorage.setItem(STORAGE_KEY, lang);
}