"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Top from "../_components/Top";
import ReportButton from "../_components/ReportButton";
import QuizCard from "../_components/QuizCard";
import Options from "../_components/Options";
import Hero from "../_components/Hero";
import { api } from "@/lib/client";
import { questionProps } from "@/lib/analytics";
import { track, analyticsId, visitor } from "@/lib/track";

export default function Play() {
  const router = useRouter();
  const [q, setQ] = useState(null);
  const [result, setResult] = useState(null);
  const [picked, setPicked] = useState(null);
  const [loadingNext, setLoadingNext] = useState(false);
  const [error, setError] = useState("");
  const shownAt = useRef(0);
  const exposure=useRef(null);
  const prefetched = useRef(null); // 정답을 보는 동안 미리 받아둔 다음 문제
  const nextRef = useRef(null); // 답한 뒤 "다음 문제" 버튼까지 내려주기

  const load = useCallback(async () => {
    setLoadingNext(true);
    const pending = prefetched.current;
    prefetched.current = null;
    const r = await (pending || api("/api/game/next"));
    setLoadingNext(false);
    setResult(null);
    setPicked(null);
    setError("");
    if (r.status === 401) return router.replace("/upload");
    if (!r.ok) {track("question_error",{mode:"unknown",status:r.status,reason:"http_error"});return setError(r.data.error || "문제를 불러오지 못했어요.");}
    setQ(r.data);
    exposure.current=analyticsId();if(r.data.mode==="empty")track("question_empty",{mode:r.data.firstDone?"extra":"first"});else track("question_view",{...questionProps(r.data.quiz,r.data.mode,r.data.index),attempt_id:exposure.current});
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
    setPicked(optionId); // 누르자마자 표시 (채점은 서버에서)
    const r = await api("/api/answer", {
      method: "POST",
      body: { quizId: q.quiz.id, optionId, ms: choiceMs, route: "game", mode: q.mode, visitor: visitor() },
    });
    if (!r.ok) {
      setPicked(null);
      track("question_error",{...questionProps(q.quiz,q.mode,q.index),status:r.status,reason:"http_error"});
      return setError(r.data.error || "답을 저장하지 못했어요.");
    }
    setResult(r.data);
    if(!r.data.duplicate)track("question_answer",{...questionProps(q.quiz,q.mode,q.index),attempt_id:exposure.current,correct:!!r.data.correct,choice_position:q.quiz.options.findIndex(o=>o.id===optionId)+1,duration_ms:performance.now()-shownAt.current,choice_ms:choiceMs,server_ms:performance.now()-requestAt});
    // 결과가 그려진 다음, 다음 문제 버튼이 화면 아래에 오도록 내려줌
    setTimeout(() => nextRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 60);
    if (!r.data.firstGameFinished) {
      const next = api("/api/game/next");
      prefetched.current = next;
      // 다음 문제가 사진 문제면 사진도 미리 받아둠
      next.then((n) => {
        const url = n.ok && n.data.quiz?.clues?.image?.url;
        if (url) new Image().src = url;
      });
    }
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
        <QuizCard quiz={q.quiz} reveal={answer} analyticsMode={q.mode} />
        {result && (
          <div className="stack" style={{ gap: 4 }}>
            <p className={`verdict ${result.correct ? "good" : "bad"}`}>{result.correct ? "Correct!" : "Wrong!"}</p>
            <p className="center" style={{ fontWeight: 800 }}>{result.correct ? "정답이에요!" : `아쉬워요! 정답은 ${answer}`}</p>
          </div>
        )}
        <Options options={q.quiz.options} onPick={pick} result={result} picked={picked} />
        {result && (
          result.firstGameFinished ? (
            <Link ref={nextRef} className="btn" href="/result" style={{ scrollMarginBottom: 24 }}>결과 보기</Link>
          ) : (
            <div className="stack" ref={nextRef} style={{ scrollMarginBottom: 24 }}>
              <button className="btn" onClick={load} disabled={loadingNext}>{loadingNext ? "불러오는 중…" : "다음 문제"}</button>
              {q.mode === "extra" && <Link className="btn ghost" href="/result">그만하고 랭킹 보기</Link>}
            </div>
          )
        )}
        <ReportButton key={q.quiz.id} quizId={q.quiz.id} route="game" />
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
