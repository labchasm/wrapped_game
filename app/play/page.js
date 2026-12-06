"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Top from "../_components/Top";
import QuizCard from "../_components/QuizCard";
import Options from "../_components/Options";
import Hero from "../_components/Hero";
import { api } from "@/lib/client";

export default function Play() {
  const router = useRouter();
  const [q, setQ] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shownAt = useRef(0);

  const load = useCallback(async () => {
    const r = await api("/api/game/next");
    setResult(null);
    setError("");
    if (r.status === 401) return router.replace("/upload");
    if (!r.ok) return setError(r.data.error || "문제를 불러오지 못했어요.");
    setQ(r.data);
    shownAt.current = performance.now();
    window.scrollTo(0, 0);
  }, [router]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function pick(optionId) {
    setBusy(true);
    const r = await api("/api/answer", {
      method: "POST",
      body: { quizId: q.quiz.id, optionId, ms: performance.now() - shownAt.current, route: "game" },
    });
    setBusy(false);
    if (!r.ok) return setError(r.data.error || "답을 저장하지 못했어요.");
    setResult(r.data);
  }

  if (error) return <Shell><p className="error">{error}</p><button className="btn ghost" onClick={load}>다시 시도</button></Shell>;
  if (!q) return <Shell><p className="muted">문제를 고르는 중…</p></Shell>;

  if (q.mode === "empty") {
    return (
      <Shell>
        <Hero label="NO MORE QUIZ" title="ALL CLEAR" art="mouse" />
        <h2>{q.firstDone ? "준비된 문제를 모두 풀었어요!" : "아직 풀 수 있는 문제가 없어요"}</h2>
        <p className="muted">새 참여자가 결산을 올리면 문제가 늘어나요. 내 퀴즈를 공유해서 문제를 늘려주세요!</p>
        <div className="spacer" />
        {q.firstDone && <Link className="btn" href="/result">내 점수 · 랭킹</Link>}
        <Link className="btn ghost" href="/me">내 퀴즈 공유하기</Link>
      </Shell>
    );
  }

  const answer = result?.distribution.options.find((o) => o.isCorrect)?.name;
  const label = q.mode === "first" ? `Q ${q.index} / ${q.total}` : `EXTRA · ${q.remaining} LEFT`;

  return (
    <>
      <Top right={label} />
      <main className="page">
        {q.mode === "first" && (
          <div className="progress" style={{ "--n": q.total }}>
            {Array.from({ length: q.total }, (_, i) => <i key={i} className={i < q.index - (result ? 0 : 1) ? "on" : ""} />)}
          </div>
        )}
        <QuizCard quiz={q.quiz} reveal={answer} />
        {result && (
          <div className="stack" style={{ gap: 4 }}>
            <p className={`verdict ${result.correct ? "good" : "bad"}`}>{result.correct ? "Correct!" : "Wrong!"}</p>
            <p className="center" style={{ fontWeight: 800 }}>{result.correct ? "정답이에요!" : `아쉬워요! 정답은 ${answer}`}</p>
          </div>
        )}
        <Options options={q.quiz.options} onPick={pick} result={result} busy={busy} />
        {result && (
          result.firstGameFinished ? (
            <Link className="btn" href="/result">결과 보기</Link>
          ) : (
            <div className="stack">
              <button className="btn" onClick={load}>다음 문제</button>
              {q.mode === "extra" && <Link className="btn ghost" href="/result">그만하고 랭킹 보기</Link>}
            </div>
          )
        )}
      </main>
    </>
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
