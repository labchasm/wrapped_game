"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Top from "./_components/Top";
import Hero from "./_components/Hero";
import { api } from "@/lib/client";
import FollowCard from "./_components/FollowCard";

const TICKER = "GUESS MY NO.1. · LAB CHASM 2026 YEAR-END · SPOTIFY · APPLE MUSIC · MELON · YOUTUBE MUSIC · ";

export default function Home() {
  const [me, setMe] = useState(undefined);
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
          <h1 className="hero-ko">음악 연말결산<br />취향 감별 <span className="en">Quiz</span></h1>
          <p className="lead" style={{ fontSize: 18, marginTop: 14, position: "relative" }}>
            내가 올해 가장 많이 들은 아티스트,<br />다른 사람이 맞힐 수 있을까?
          </p>
        </Hero>

        {/* 시작 버튼은 첫 화면 안에 보이게 히어로 바로 아래 */}
        {/* 내 기록을 불러오는 동안엔 버튼을 안 보여줌 (재방문자에게 '올리고 시작하기'가 잠깐 뜨지 않게) */}
        {me === undefined ? (
          <div className="btn" aria-busy="true" style={{ opacity: 0.35, pointerEvents: "none" }}>불러오는 중…</div>
        ) : hasQuiz ? (
          <div className="stack" style={{ gap: 14 }}>
            <Link className="btn" href="/me">내 퀴즈 응답 보기 · 공유하기</Link>
            <Link className="btn ghost" href="/play">{me.firstGame?.done ? "계속 플레이하기" : me.firstGame?.started ? "게임 이어하기" : "다른 사람 1위 맞히기"}</Link>
            {me.firstGame?.done && <Link className="btn ghost" href="/result">내 점수 · 랭킹</Link>}
          </div>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            <Link className="btn" href="/upload">내 퀴즈 만들기</Link>
            <Link className="btn ghost" href="/taste">다른 사람 퀴즈 먼저 풀어보기</Link>
          </div>
        )}

        <div className="marquee" aria-hidden><span>{TICKER.repeat(4)}</span></div>

        <p className="muted">
          내 연말 결산을 올리고, 다른 리스너의 1위도 맞혀보세요.
        </p>

        <div className="steps">
          <Step n="01" t="내 연말 결산 올리기" d="Spotify · Apple Music · Melon · YouTube Music" />
          <Step n="02" t="내 퀴즈 공유하기" d="친구들은 내 1위를 맞힐 수 있을까?" />
          <Step n="03" t="다른 사람의 1위 맞히기" d="원할 때 언제든 · 5문제 풀면 랭킹까지" />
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
