"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Top from "../_components/Top";
import { useT } from "../_components/Lang";
import ReportButton from "../_components/ReportButton";
import QuizCard from "../_components/QuizCard";
import Options from "../_components/Options";
import Hero from "../_components/Hero";
import { api } from "@/lib/client";
import { questionProps } from "@/lib/analytics";
import { track, analyticsId, visitor } from "@/lib/track";

export default function Play() {
  const router = useRouter();
  const { t } = useT();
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
    if (!r.ok) {track("question_error",{mode:"unknown",status:r.status,reason:"http_error"});return setError(r.data.error || "err_load_q");}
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
      return setError(r.data.error || "err_save_answer");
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

  if (error) return <Shell><p className="error">{t(error)}</p><button className="btn ghost" onClick={load}>{t("retry")}</button></Shell>;
  if (!q) return <Shell><p className="muted">{t("picking")}</p></Shell>;

  if (q.mode === "empty") {
    return (
      <Shell>
        <Hero label="NO MORE QUIZ" title="ALL CLEAR" art="mouse" />
        <h2>{t(q.firstDone ? "play_all_done" : "play_none")}</h2>
        <p className="muted">{t("play_empty_note")}</p>
        <div className="spacer" />
        {q.firstDone && <Link className="btn" href="/result">{t("my_score")}</Link>}
        <Link className="btn ghost" href="/me">{t("share_my_quiz")}</Link>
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
            <p className="center" style={{ fontWeight: 800 }}>{result.correct ? t("right") : t("wrong", { answer })}</p>
          </div>
        )}
        <Options options={q.quiz.options} onPick={pick} result={result} picked={picked} />
        {result && (
          result.firstGameFinished ? (
            <Link ref={nextRef} className="btn" href="/result" style={{ scrollMarginBottom: 24 }}>{t("see_result")}</Link>
          ) : (
            <div className="stack" ref={nextRef} style={{ scrollMarginBottom: 24 }}>
              <button className="btn" onClick={load} disabled={loadingNext}>{loadingNext ? t("loading") : t("next")}</button>
              {q.mode === "extra" && <Link className="btn ghost" href="/result">{t("stop_rank")}</Link>}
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
