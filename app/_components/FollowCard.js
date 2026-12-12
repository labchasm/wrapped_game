"use client";
// 랩캐즘 인스타 팔로우 카드 — 매거진 표지 느낌의 흰 페이퍼 블록. 화면 아래쪽에 둠
// 인스타 앱 안 브라우저에서는 instagram.com 링크를 앱이 가로채 프로필로 바로 열어 줌
import { track } from "@/lib/track";
import { useEffect, useRef } from "react";
import { useT } from "./Lang";

export const INSTAGRAM_URL = "https://www.instagram.com/lab_chasm/";

export default function FollowCard({ from }) {
  const { t } = useT();
  const button = useRef(null);
  useEffect(() => {
    if (!button.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => { if (entries.some(e => e.isIntersecting && e.intersectionRatio >= .5)) { track("follow_impression", { from }); observer.disconnect(); } }, { threshold: .5 });
    observer.observe(button.current);
    return () => observer.disconnect();
  }, [from]);
  return (
    <section className="paper follow-card">
      <div className="follow-mast">
        <span className="brand"><img className="brand-wordmark" src="/brand/wordmark-black.svg" alt="LAB CHASM" width={114} height={18} /></span>
        <span className="follow-id">@lab_chasm</span>
      </div>
      <h2 className="follow-title">{t("follow_title")}</h2>
      <a ref={button} className="btn small follow-btn" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("follow_click", { from })}>
        {t("follow_btn")} <span aria-hidden>↗</span>
      </a>
    </section>
  );
}
