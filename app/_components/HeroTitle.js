"use client";
import { useT, Rich } from "./Lang";

// 홈·친구 퀴즈 오류 화면 큰 제목. 한국어는 카트고딕+Quiz(ANTON), 영어는 전부 ANTON
export default function HeroTitle() {
  const { t, lang } = useT();
  return lang === "en"
    ? <h1 className="hero-en"><Rich text={t("hero_title")} /></h1>
    : <h1 className="hero-ko"><Rich text={t("hero_title")} em="span" emClass="en" /></h1>;
}
