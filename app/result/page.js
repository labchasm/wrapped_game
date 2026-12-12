"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import Hero from "../_components/Hero";
import { api } from "@/lib/client";
import { track } from "@/lib/track";
import FollowCard from "../_components/FollowCard";

export default function Result() {
  const [me, setMe] = useState(undefined);
  useEffect(() => {
    api("/api/me").then((r)=>{setMe(r.data.player||null);if(r.ok&&r.data.player?.firstGame?.done)track("result_view",{mode:"first"})});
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
  // 첫 게임 뒤 문제를 더 풀었으면 맨 위 점수·상위 %도 지금 기록(누적)으로 보여 줌
  const more = !!rk && rk.answered > fg.total;
  const shown = more ? { correct: rk.correct, total: rk.answered } : fg;
  const top = rk?.topPercent ?? fg.topPercent;
  return (
    <>
      <Top right="STEP 03 / 03" />
      <main className="page">
        <Hero label={more ? "03. RESULT · 누적" : "03. RESULT · 첫 게임"} art="bulb">
          <div className="big-score">{shown.correct}<small> / {shown.total}</small></div>
          <p style={{ fontWeight: 800, marginTop: 6 }}>{more ? "지금까지 푼 문제 정답" : "문제 정답"}</p>
        </Hero>
        <p className="lead" style={{ fontSize: 21, lineHeight: 1.35 }}>
          {top != null
            ? <>당신의 음악 취향 추리력은 랩캐즘 참여자 중 <em className="hl">상위 {top}%</em>입니다.</>
            : message(shown.correct, shown.total)}
        </p>

        {/* 순위만 크게. 점수 계산 설명은 접어 둠 */}
        {rk && (
          <div className="card paper stack" style={{ paddingBottom: 14 }}>
            <div className="section-title"><span className="n">RANK.</span><b>지금 내 순위</b></div>
            <div className="big-score" style={{ fontSize: 56 }}>{rk.rank}위<small> / {rk.count}명</small></div>
            <details>
              <summary className="muted small" style={{ cursor: "pointer" }}>점수 자세히 보기</summary>
              <div className="stats" style={{ marginTop: 10 }}>
                {rk.topPercent != null && <div className="stat"><span className="muted small">상위</span><b>{rk.topPercent}%</b></div>}
                <div className="stat"><span className="muted small">누적 정답</span><b>{rk.correct} / {rk.answered}</b></div>
                <div className="stat"><span className="muted small">랭킹 점수</span><b>{rk.score}</b></div>
                {rk.average != null && <div className="stat"><span className="muted small">전체 평균 정답률</span><b>{rk.average}%</b></div>}
              </div>
              <p className="muted small" style={{ marginTop: 8 }}>
                랭킹 점수는 누적 정답 수와 정답률을 곱해 계산해요.
              </p>
            </details>
          </div>
        )}

        <div className="spacer" />
        {/* 퍼지려면 공유가 1순위. 스토리 이미지·카톡 등 공유는 내 퀴즈 화면(/me)에 모아 둠 */}
        {me.myQuiz && <Link className="btn" href="/me">내 퀴즈 결과 보고 공유하기</Link>}
        <Link className={me.myQuiz ? "btn ghost" : "btn"} href="/play">문제 더 풀고 랭킹 올리기</Link>
        <FollowCard from="result" />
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
