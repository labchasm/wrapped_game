"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import Hero from "../_components/Hero";
import { api } from "@/lib/client";

export default function Result() {
  const [me, setMe] = useState(undefined);
  useEffect(() => {
    api("/api/me").then((r) => setMe(r.data.player || null));
  }, []);
  if (me === undefined) return <><Top /><main className="page"><p className="muted">불러오는 중…</p></main></>;
  const fg = me?.firstGame;
  if (!fg?.done) {
    return (
      <>
        <Top />
        <main className="page">
          <h2>아직 첫 게임을 마치지 않았어요</h2>
          <Link className="btn" href={me?.myQuiz ? "/play" : "/upload"}>게임하러 가기</Link>
        </main>
      </>
    );
  }
  const rk = me.ranking;
  return (
    <>
      <Top right="STEP 03 / 03" />
      <main className="page">
        <Hero label="03. RESULT · 첫 게임" art="bulb">
          <div className="big-score">{fg.correct}<small> / {fg.total}</small></div>
          <p style={{ fontWeight: 800, marginTop: 6 }}>문제 정답</p>
        </Hero>
        <p className="lead" style={{ fontSize: 21, lineHeight: 1.35 }}>
          {fg.topPercent != null
            ? <>당신의 음악 취향 추리력은 랩캐즘 참여자 중 <em className="hl">상위 {fg.topPercent}%</em>입니다.</>
            : message(fg.correct, fg.total)}
        </p>

        {rk && (
          <div className="card paper stack" style={{ paddingBottom: 18 }}>
            <div className="section-title"><span className="n">RANK.</span><b>지금 내 랭킹</b></div>
            <div className="stats">
              <div className="stat big"><span className="muted small">순위</span><b>{rk.rank}위 <span className="muted small">/ {rk.count}명</span></b></div>
              <div className="stat big"><span className="muted small">상위</span><b>{rk.topPercent != null ? `${rk.topPercent}%` : "집계 중"}</b></div>
              <div className="stat"><span className="muted small">누적 정답</span><b>{rk.correct} / {rk.answered}</b></div>
              <div className="stat"><span className="muted small">랭킹 점수</span><b>{rk.score}</b></div>
            </div>
            <p className="muted small">
              랭킹 점수 = 누적 정답 수 × 정답률. 더 풀수록 오르지만 찍으면 정답률이 깎여요.
              {rk.average != null && ` 전체 평균 정답률 ${rk.average}%.`}
              {rk.topPercent == null && " 참여자가 더 모이면 상위 %가 보여요."}
            </p>
          </div>
        )}

        <div className="spacer" />
        <Link className="btn" href="/play">문제 더 풀고 랭킹 올리기</Link>
        <Link className="btn ghost" href="/me">내 퀴즈 공유 · 응답 보기</Link>
      </main>
    </>
  );
}

function message(c, t) {
  const r = t ? c / t : 0;
  if (r >= 0.8) return "취향 읽는 귀가 남다르네요!";
  if (r >= 0.5) return "꽤 잘 맞혔어요. 조금만 더 하면 상위권!";
  return "남의 취향은 역시 어렵죠. 더 풀면서 감을 잡아봐요!";
}
