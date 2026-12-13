"use client";
// 맛보기: 결산을 올리기 전에 다른 사람 1위를 몇 문제 더 맞혀보기 (공유 링크를 풀고 온 사람용)
// 몇 문제 풀었는지는 이 탭(sessionStorage)에만 셈. 다 풀면 "내 결산 올리기"로 안내
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Top from "../_components/Top";
import { useT } from "../_components/Lang";
import ReportButton from "../_components/ReportButton";
import FollowCard from "../_components/FollowCard";
import QuizCard from "../_components/QuizCard";
import Options from "../_components/Options";
import { api } from "@/lib/client";
import { questionProps } from "@/lib/analytics";
import { track, analyticsId, visitor } from "@/lib/track";

const SIZE = 3;
const KEY = "wg_taste";
const readCount = () => {
  try {
    return Number(sessionStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
};

export default function Taste() {
  const router = useRouter();
  const { t } = useT();
  const [q, setQ] = useState(null);
  const [count, setCount] = useState(0);
  const [result, setResult] = useState(null);
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const shownAt = useRef(0);
  const exposure=useRef(null);
  const nextRef = useRef(null);

  const load = useCallback(async () => {
    const n = readCount();
    setCount(n);
    if (n >= SIZE) return setOver(true);
    const r = await api("/api/game/taste");
    if (!r.ok) {track("question_error",{mode:"taste",status:r.status,reason:"http_error"});return setError(r.data.error || "err_load_q");}
    if (r.data.mode === "player") return router.replace("/play");
    if (r.data.mode !== "taste") {track("question_empty",{mode:"taste"});return setOver(true);}
    setResult(null);
    setPicked(null);
    setQ(r.data.quiz);
    exposure.current=analyticsId();track("question_view",{...questionProps(r.data.quiz,"taste",n+1),attempt_id:exposure.current});
    shownAt.current = performance.now();
    window.scrollTo(0, 0);
  }, [router]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function pick(optionId) {
    if (picked) return;
    const choiceMs = performance.now() - shownAt.current;
    const requestAt = performance.now();
    setPicked(optionId);
    const r = await api("/api/answer", { method: "POST", body: { quizId: q.id, optionId, ms: choiceMs, route: "share", mode: "taste", visitor: visitor() } });
    if (!r.ok) {
      setPicked(null);
      track("question_error",{...questionProps(q,"taste",count+1),status:r.status,reason:"http_error"});
      return setError(r.data.error || "err_save_answer");
    }
    const n = readCount() + 1;
    try {
      sessionStorage.setItem(KEY, String(n));
    } catch {}
    setCount(n);
    setResult(r.data);
    if(!r.data.duplicate)track("question_answer",{...questionProps(q,"taste",n),attempt_id:exposure.current,correct:!!r.data.correct,choice_position:q.options.findIndex(o=>o.id===optionId)+1,duration_ms:performance.now()-shownAt.current,choice_ms:choiceMs,server_ms:performance.now()-requestAt});
    if(n===SIZE)track("taste_complete",{answered_count:n});
    setTimeout(() => nextRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 60);
  }

  if (error) return <Shell><p className="error">{t(error)}</p><Link className="btn" href="/upload" onClick={() => track("cta_upload", { from: "taste" })}>{t("make_own")}</Link></Shell>;
  if (over && !q) return <Shell><YourTurn /><FollowCard from="taste" /></Shell>;
  if (!q) return <Shell><p className="muted">{t("picking")}</p></Shell>;

  const answer = result?.distribution.options.find((o) => o.isCorrect)?.name;
  const last = count >= SIZE;
  return (
    <>
      <Top right={`TRY · ${Math.min(count + (result ? 0 : 1), SIZE)} / ${SIZE}`} />
      <main className="page">
        <p className="muted small">{t("taste_note")}</p>
        <QuizCard quiz={q} reveal={answer} analyticsMode={"taste"} />
        {result && (
          <div className="stack" style={{ gap: 4 }}>
            <p className={`verdict ${result.correct ? "good" : "bad"}`}>{result.correct ? "Correct!" : "Wrong!"}</p>
            <p className="center" style={{ fontWeight: 800 }}>{result.correct ? t("right") : t("wrong", { answer })}</p>
          </div>
        )}
        <Options options={q.options} onPick={pick} result={result} picked={picked} />
        {result && (
          <div ref={nextRef} style={{ scrollMarginBottom: 24 }} className="stack">
            {last ? <><YourTurn /><FollowCard from="taste" /></> : <button className="btn" onClick={load}>{t("taste_next", { n: count + 1, total: SIZE })}</button>}
          </div>
        )}
        <ReportButton key={q.id} quizId={q.id} route="taste" />
      </main>
    </>
  );
}

function YourTurn() {
  const { t } = useT();
  return (
    <div className="paper stack" style={{ marginTop: 8 }}>
      <p className="label">YOUR TURN</p>
      <h2 style={{ fontFamily: "var(--font-head)", fontWeight: 400, fontSize: 34, lineHeight: 1 }}>WHAT&apos;S YOUR NO.1?</h2>
      <p className="muted small">{t("taste_your_turn")}</p>
      <Link className="btn" href="/upload" onClick={() => track("cta_upload", { from: "taste" })}>{t("make_own")}</Link>
    </div>
  );
}

function Shell({ children }) {
  return (
    <>
      <Top />
      <main className="page">{children}</main>
    </>
  );
}
