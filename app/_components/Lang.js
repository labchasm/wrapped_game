"use client";
// 화면 언어: layout 이 정한 언어(lang)를 받아 모든 화면에 나눠줌. 맨 위 KO | EN 버튼으로 바꾸면 쿠키에 기억
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { LANG_COOKIE, t as translate } from "@/lib/i18n";

const Ctx = createContext({ lang: "ko", setLang: () => {} });

export function LangProvider({ lang: initial, children }) {
  const [lang, setLangState] = useState(initial);
  const setLang = useCallback((next) => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    // 주소에 ?lang= 이 남아 있으면 새로고침 때 되돌아가니 지움
    const u = new URL(window.location.href);
    if (u.searchParams.has("lang")) {
      u.searchParams.delete("lang");
      window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    }
    setLangState(next);
  }, []);
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// const { t, lang } = useT();  t("wrong", { answer })
export function useT() {
  const { lang, setLang } = useContext(Ctx);
  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  return { t, lang, setLang };
}

// 문구 속 \n → 줄바꿈, *글자* → 강조 태그(em 기본, 화면에 따라 span.en 등)
export function Rich({ text, em: Em = "em", emClass }) {
  return text.split("\n").map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line.split(/\*(.+?)\*/).map((part, j) => (j % 2 ? <Em key={j} className={emClass}>{part}</Em> : part))}
    </span>
  ));
}

export function LangSwitch() {
  const { lang, setLang, t } = useT();
  return (
    <div className="lang-switch" role="group" aria-label={t("lang_switch")}>
      {[["ko", "KO"], ["en", "EN"]].map(([code, label]) => (
        <button key={code} type="button" className={lang === code ? "on" : ""} aria-pressed={lang === code} onClick={() => lang !== code && setLang(code)}>
          {label}
        </button>
      ))}
    </div>
  );
}
