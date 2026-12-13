"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Top from "./_components/Top";
import Hero from "./_components/Hero";
import { api } from "@/lib/client";
import FollowCard from "./_components/FollowCard";
import { useT, Rich } from "./_components/Lang";
import HeroTitle from "./_components/HeroTitle";

const TICKER = "GUESS MY NO.1. · LAB CHASM 2026 YEAR-END · SPOTIFY · APPLE MUSIC · MELON · YOUTUBE MUSIC · ";

export default function Home() {
  const [me, setMe] = useState(undefined);
  const { t } = useT();
  useEffect(() => {
    // 서버가 잠깐 실패해도 처음 온 사람으로 보지 않게 한 번 더 물어봄
    const load = (retry) =>
      api("/api/me").then((r) => (r.ok || !retry ? setMe(r.data.player || null) : setTimeout(() => load(false), 800)));
    load(true);
  }, []);
  const hasQuiz = !!me?.myQuiz;

  return (
    <>
      <Top right="2026 YEAR-END" />
      <main className="page">
        <Hero className="home" label="LAB CHASM 2026" art="dancers">
          <HeroTitle />
          <p className="lead" style={{ fontSize: 18, marginTop: 14, position: "relative" }}>
            <Rich text={t("hero_lead")} />
          </p>
        </Hero>

        {/* 시작 버튼은 첫 화면 안에 보이게 히어로 바로 아래 */}
        {/* 내 기록을 불러오는 동안엔 버튼을 안 보여줌 (재방문자에게 '올리고 시작하기'가 잠깐 뜨지 않게) */}
        {me === undefined ? (
          <div className="btn" aria-busy="true" style={{ opacity: 0.35, pointerEvents: "none" }}>{t("loading")}</div>
        ) : hasQuiz ? (
          <div className="stack" style={{ gap: 14 }}>
            <Link className="btn" href="/me">{t("home_view_share")}</Link>
            <Link className="btn ghost" href="/play">{t(me.firstGame?.done ? "home_keep_playing" : me.firstGame?.started ? "home_resume" : "home_guess")}</Link>
            {me.firstGame?.done && <Link className="btn ghost" href="/result">{t("my_score")}</Link>}
          </div>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            <Link className="btn" href="/upload">{t("make_quiz")}</Link>
            <Link className="btn ghost" href="/taste">{t("home_taste")}</Link>
          </div>
        )}

        <div className="marquee" aria-hidden><span>{TICKER.repeat(4)}</span></div>

        <p className="muted">
          {t("home_intro")}
        </p>

        <div className="steps">
          <Step n="01" t={t("step1_t")} d="Spotify · Apple Music · Melon · YouTube Music" />
          <Step n="02" t={t("share_my_quiz")} d={t("step2_d")} />
          <Step n="03" t={t("step3_t")} d={t("step3_d")} />
        </div>

        <FollowCard from="home" />

      </main>
    </>
  );
}

function Step({ n, t, d }) {
  return (
    <div className="step">
      <span className="n">{n}</span>
      <div>
        <h3 style={{ fontSize: 16 }}>{t}</h3>
        <p className="muted small">{d}</p>
      </div>
    </div>
  );
}
