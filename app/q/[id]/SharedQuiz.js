"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Top from "../../_components/Top";
import FollowCard from "../../_components/FollowCard";
import { useT, Rich } from "../../_components/Lang";
import HeroTitle from "../../_components/HeroTitle";
import ReportButton from "../../_components/ReportButton";
import QuizCard from "../../_components/QuizCard";
import Options from "../../_components/Options";
import Hero from "../../_components/Hero";
import { track, analyticsId, visitor } from "@/lib/track";
import { api } from "@/lib/client";
import { questionProps } from "@/lib/analytics";

export default function SharedQuiz({ id }) {
  const router = useRouter();
  const { t } = useT();
  const [data, setData] = useState(null);
  const [result, setResult] = useState(null);
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState("");
  const shownAt = useRef(0);
  const exposure=useRef(null);

  useEffect(() => {
    api(`/api/quiz/${id}`).then((r) => {
      if (!r.ok) {track("question_error",{mode:"share",quiz_id:id,status:r.status,reason:r.status===404?"not_found":"http_error"});return setError(r.data.error || "err_quiz_404");}
      if (r.data.mine) return router.replace("/me");
      setData(r.data);
    exposure.current=analyticsId();if(!r.data.answered)track("question_view",{...questionProps(r.data.quiz,"share",1),attempt_id:exposure.current});
      if (r.data.answered) setResult(r.data.answered);
      shownAt.current = performance.now();
    });
  }, [id, router]);

  async function pick(optionId) {
    if (picked) return;
    const choiceMs = performance.now() - shownAt.current;
    const requestAt = performance.now();
    setPicked(optionId);
    const r = await api("/api/answer", { method: "POST", body: { quizId: id, optionId, ms: choiceMs, route: "share", mode: "share", visitor: visitor() } });
    if (!r.ok) {track("question_error",{mode:"share",quiz_id:id,status:r.status,reason:"http_error"});return setError(r.data.error || "err_save_answer");}
    setResult(r.data);
    if(!r.data.duplicate)track("question_answer",{...questionProps(data.quiz,"share",1),attempt_id:exposure.current,correct:!!r.data.correct,choice_position:data.quiz.options.findIndex(o=>o.id===optionId)+1,duration_ms:performance.now()-shownAt.current,choice_ms:choiceMs,server_ms:performance.now()-requestAt});
    track("share_answer", { correct: !!r.data.correct });
  }

  // 삭제된 퀴즈 등: 여기서 끝나지 않게 무슨 게임인지 보여주고 홈으로
  if (error) {
    return (
      <>
        <Top />
        <main className="page">
          <Hero className="home" label="LAB CHASM 2026" art="dancers">
            <HeroTitle />
            <p className="lead" style={{ fontSize: 18, marginTop: 14, position: "relative" }}><Rich text={t("hero_lead")} /></p>
          </Hero>
          <p className="error">{t(error)} {t("shared_gone")}</p>
          <Link className="btn" href="/">{t("shared_go")}</Link>
        </main>
      </>
    );
  }
  if (!data) return <><Top /><main className="page"><p className="muted">{t("loading")}</p></main></>;
  const answer = result?.distribution.options.find((o) => o.isCorrect)?.name;

  return (
    <>
      <Top right="SHARED QUIZ" />
      <main className="page">
        <QuizCard quiz={data.quiz} reveal={answer} analyticsMode={"share"} />
        {result && (
          <div className="stack" style={{ gap: 4 }}>
            <p className={`verdict ${result.correct ? "good" : "bad"}`}>{result.correct ? "Correct!" : "Wrong!"}</p>
            <p className="center" style={{ fontWeight: 800 }}>{result.correct ? t("shared_right") : t("shared_wrong", { answer })}</p>
          </div>
        )}
        <Options options={data.quiz.options} onPick={pick} result={result} picked={picked} />
        {result && (
          <div className="paper stack" style={{ marginTop: 8 }}>
            <p className="label">YOUR TURN</p>
            <h2 style={{ fontFamily: "var(--font-head)", fontWeight: 400, fontSize: 34, lineHeight: 1 }}>WHAT&apos;S YOUR NO.1?</h2>
            <p className="muted small">{t("shared_your_turn")}</p>
            <Link className="btn" href="/upload" onClick={() => track("cta_upload", { from: "shared" })}>{t("make_own")}</Link>
            {/* 결산 캡처가 아직 없는 사람도 바로 떠나지 않게 */}
            <Link className="btn ghost" style={{ color: "var(--black)", borderColor: "var(--black)" }} href="/taste" onClick={() => track("taste_start")}>{t("shared_more")}</Link>
          </div>
        )}
        {result && <FollowCard from="shared" />}
        <ReportButton quizId={id} route="share" />
      </main>
    </>
  );
}
