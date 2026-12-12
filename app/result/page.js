"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import Hero from "../_components/Hero";
import { api } from "@/lib/client";
import { track } from "@/lib/track";
import { useT, Rich } from "../_components/Lang";
import FollowCard from "../_components/FollowCard";

export default function Result() {
  const [me, setMe] = useState(undefined);
  const { t } = useT();
  useEffect(() => {
    api("/api/me").then((r)=>{setMe(r.data.player||null);if(r.ok&&r.data.player?.firstGame?.done)track("result_view",{mode:"first"})});
  }, []);
  if (me === undefined) return <><Top /><main className="page"><p className="muted">{t("loading")}</p></main></>;
  const fg = me?.firstGame;
  if (!fg?.done) {
    return (
      <>
        <Top />
        <main className="page">
          <h2>{t("rs_not_done")}</h2>
          <Link className="btn" href={me?.myQuiz ? "/play" : "/upload"}>{t("rs_go")}</Link>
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
        <Hero label={t(more ? "rs_label_more" : "rs_label")} art="bulb">
          <div className="big-score">{shown.correct}<small> / {shown.total}</small></div>
          <p style={{ fontWeight: 800, marginTop: 6 }}>{t(more ? "rs_correct_more" : "rs_correct")}</p>
        </Hero>
        <p className="lead" style={{ fontSize: 21, lineHeight: 1.35 }}>
          {top != null
            ? <Rich text={t("rs_top", { p: top })} emClass="hl" />
            : t(message(shown.correct, shown.total))}
        </p>

        {/* 순위만 크게. 점수 계산 설명은 접어 둠 */}
        {rk && (
          <div className="card paper stack" style={{ paddingBottom: 14 }}>
            <div className="section-title"><span className="n">RANK.</span><b>{t("rs_rank_title")}</b></div>
            <div className="big-score" style={{ fontSize: 56 }}>{t("rs_rank", { rank: rk.rank })}<small>{t("rs_of", { n: rk.count })}</small></div>
            <details>
              <summary className="muted small" style={{ cursor: "pointer" }}>{t("rs_details")}</summary>
              <div className="stats" style={{ marginTop: 10 }}>
                {rk.topPercent != null && <div className="stat"><span className="muted small">{t("rs_top_label")}</span><b>{rk.topPercent}%</b></div>}
                <div className="stat"><span className="muted small">{t("rs_total_correct")}</span><b>{rk.correct} / {rk.answered}</b></div>
                <div className="stat"><span className="muted small">{t("rs_score")}</span><b>{rk.score}</b></div>
                {rk.average != null && <div className="stat"><span className="muted small">{t("rs_avg")}</span><b>{rk.average}%</b></div>}
              </div>
              <p className="muted small" style={{ marginTop: 8 }}>
                {t("rs_score_note")}
              </p>
            </details>
          </div>
        )}

        <div className="spacer" />
        {/* 퍼지려면 공유가 1순위. 스토리 이미지·카톡 등 공유는 내 퀴즈 화면(/me)에 모아 둠 */}
        {me.myQuiz && <Link className="btn" href="/me">{t("rs_to_me")}</Link>}
        <Link className={me.myQuiz ? "btn ghost" : "btn"} href="/play">{t("rs_more")}</Link>
        <FollowCard from="result" />
      </main>
    </>
  );
}

function message(c, t) {
  const r = t ? c / t : 0;
  if (r >= 0.8) return "rs_msg_hi";
  if (r >= 0.5) return "rs_msg_mid";
  return "rs_msg_lo";
}
