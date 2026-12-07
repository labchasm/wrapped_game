"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Top from "../../_components/Top";
import QuizCard from "../../_components/QuizCard";
import Options from "../../_components/Options";
import { api } from "@/lib/client";

export default function SharedQuiz({ id }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [result, setResult] = useState(null);
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState("");
  const shownAt = useRef(0);

  useEffect(() => {
    api(`/api/quiz/${id}`).then((r) => {
      if (!r.ok) return setError(r.data.error || "퀴즈를 찾을 수 없어요.");
      if (r.data.mine) return router.replace("/me");
      setData(r.data);
      if (r.data.answered) setResult(r.data.answered);
      shownAt.current = performance.now();
    });
  }, [id, router]);

  async function pick(optionId) {
    if (picked) return;
    setPicked(optionId);
    const r = await api("/api/answer", { method: "POST", body: { quizId: id, optionId, ms: performance.now() - shownAt.current, route: "share" } });
    if (!r.ok) return setError(r.data.error || "답을 저장하지 못했어요.");
    setResult(r.data);
  }

  if (error) return <><Top /><main className="page"><p className="error">{error}</p><Link className="btn" href="/">GUESS MY NO.1. 하러 가기</Link></main></>;
  if (!data) return <><Top /><main className="page"><p className="muted">불러오는 중…</p></main></>;
  const answer = result?.distribution.options.find((o) => o.isCorrect)?.name;

  return (
    <>
      <Top right="SHARED QUIZ" />
      <main className="page">
        <QuizCard quiz={data.quiz} reveal={answer} />
        {result && (
          <div className="stack" style={{ gap: 4 }}>
            <p className={`verdict ${result.correct ? "good" : "bad"}`}>{result.correct ? "Correct!" : "Wrong!"}</p>
            <p className="center" style={{ fontWeight: 800 }}>{result.correct ? "정답! 취향을 꿰뚫고 있네요" : `땡! 정답은 ${answer}`}</p>
          </div>
        )}
        <Options options={data.quiz.options} onPick={pick} result={result} picked={picked} />
        {result && (
          <div className="paper stack" style={{ marginTop: 8 }}>
            <p className="label">YOUR TURN</p>
            <h2 style={{ fontFamily: "var(--font-head)", fontWeight: 400, fontSize: 34, lineHeight: 1 }}>WHAT&apos;S YOUR NO.1?</h2>
            <p className="muted small">내 연말 결산을 올리면 다른 사람들의 1위도 맞혀볼 수 있어요.</p>
            <Link className="btn" href="/upload">내 결산 올리고 시작하기</Link>
          </div>
        )}
      </main>
    </>
  );
}
