"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import Hero from "../_components/Hero";
import QuizCard from "../_components/QuizCard";
import { track } from "@/lib/track";
import { quizFormat } from "@/lib/analytics";
import { api } from "@/lib/client";
import ShareRow from "../_components/ShareRow";
import { preloadKakao } from "../_components/kakao";
import { PUBLIC_SITE_URL, shareTitle, shareDescription, shareImage, quizShareUrl } from "@/lib/share";
import { useT } from "../_components/Lang";

export default function Me() {
  const router = useRouter();
  const { t, lang } = useT();
  const [me, setMe] = useState(undefined);
  const [note, setNote] = useState("");
  const [ownerNote, setOwnerNote] = useState("");
  const [switching, setSwitching] = useState(false);
  const [isNew, setIsNew] = useState(false);
  useEffect(() => {
    api("/api/me").then((r)=>{setIsNew(new URLSearchParams(window.location.search).has("new"));setMe(r.data.player||null);const q=r.data.player?.myQuiz;if(r.ok&&q)track("my_quiz_view",{quiz_id:q.id,format:quizFormat(q),response_count:q.distribution?.total||0})});
    preloadKakao();
  }, []);

  if (me === undefined) return <><Top /><main className="page"><p className="muted">{t("loading")}</p></main></>;
  const q = me?.myQuiz;
  if (!q) {
    return (
      <>
        <Top />
        <main className="page">
          <h2>{t("me_none")}</h2>
          <p className="muted">{t("me_none_note")}</p>
          <Link className="btn" href="/upload">{t("me_upload")}</Link>
        </main>
      </>
    );
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const quizUrl = quizShareUrl(q.id, lang);
  const ownerUrl = `${origin}/r/${me.secret}`;
  const copy = async (text, msg, set = setNote) => {
    await navigator.clipboard?.writeText(text).catch(() => {});
    set(msg);
  };
  // 사진 문제 ↔ 글자형 바꾸기 (사진은 지우지 않고 숨기기만)
  const setPhoto = async (photo) => {
    setSwitching(true);
    const r = await api("/api/me", { method: "PATCH", body: { photo } });
    setSwitching(false);
    if(r.ok){setMe(r.data.player);track("quiz_format_change",{quiz_id:q.id,previous:quizFormat(q),current:quizFormat(r.data.player?.myQuiz)})}
    setNote("");
  };
  const del = async () => {
    if (!confirm(t("me_delete_confirm"))) return;
    await api("/api/me", { method: "DELETE" });
    router.replace("/");
  };

  const d = q.distribution;
  return (
    <>
      <Top right="MY QUIZ" />
      <main className="page">
        {isNew ? (
          <>
            <Hero className="compact" label="MY QUIZ" title={<>Quiz<br />ready!</>} art="megaphone" />
            <h2>{t("me_new_title")}</h2>
            <p className="muted small" style={{ marginTop: -6 }}>{t("me_new_sub")}</p>
          </>
        ) : (
          <Hero className="compact" label="MY QUIZ" title={<>Who knows<br />my no.1?</>} art="megaphone" />
        )}
        {isNew ? (<>
        <div className="card paper stack" style={{ paddingBottom: 20 }}>
          <div className="section-title"><span className="n">SHARE.</span><b>{t("share_my_quiz")}</b></div>
          <p className="muted small">{t("me_share_sub")}</p>
          {/* 친구에게 보이는 모습을 공유 전에 확인. 펼치면 검은 바탕 안에 퀴즈 카드 */}
          <details className="quiz-peek">
            <summary onClick={e=>{if(!e.currentTarget.parentElement.open)track("quiz_preview_open",{quiz_id:q.id,format:quizFormat(q)})}}>{t("me_preview")}</summary>
            <div className="quiz-peek-body"><QuizCard quiz={q} /></div>
          </details>
          <ShareRow
            from="me"
            quiz={q}
            url={quizUrl}
            title={shareTitle(lang)}
            description={shareDescription(lang)}
            imageUrl={`${PUBLIC_SITE_URL}${shareImage(lang)}`}
          />
          {!q.playable && (
            <p className="muted small" style={{ color: "var(--paper-muted)" }}>
              {q.unlistedReason === "unverified"
                ? t("me_unl_unverified")
                : q.unlistedReason === "admin"
                ? t("me_unl_admin")
                : q.unlistedReason === "duplicate"
                ? t("me_unl_dup")
                : t("me_unl_consent")}
            </p>
          )}
        </div>

        <h2>{t("me_resp_title")}</h2>
        <div className="card stack">
          {d.total === 0 ? (
            <p className="muted">{t("me_resp_none")}</p>
          ) : (
            <>
              <p style={{ fontWeight: 700 }}>{t("me_resp_total", { n: d.total })}</p>
              <div className="stack">
                {d.options.map((o) => (
                  <div key={o.id} className={`opt ${o.isCorrect ? "correct" : ""}`} style={{ cursor: "default" }}>
                    <i className="bar" style={{ width: `${o.pct}%` }} />
                    <span className="nm">{o.name}{o.isCorrect ? t("me_real") : ""}</span>
                    <span className="small" style={{ fontWeight: 800 }}>{t("me_count", { pct: o.pct, n: o.count })}</span>
                  </div>
                ))}
              </div>
              <p className="muted small">
                {q.mostPicked === q.answer
                  ? t("me_rate_good", { p: q.correctRate })
                  : t("me_rate_bad", { name: q.mostPicked, p: q.correctRate })}
              </p>
            </>
          )}
          {/* 다른 폰·브라우저에서 다시 보기용 비밀 링크 (주인 링크). 퍼뜨리면 안 되니 복사할 때 경고 */}
          <div className="row owner-row">
            <span className="small">{t("me_owner_q")}</span>
            <button className="btn ghost small" style={{ width: "auto" }} onClick={() => (track("owner_link_copy"), copy(ownerUrl, t("me_owner_copied"), setOwnerNote))}>{t("me_owner_btn")}</button>
          </div>
          {ownerNote && <p className="small" style={{ color: "var(--accent)" }}>{ownerNote}</p>}
        </div>

        {!me.firstGame?.started && (
          <div className="card stack">
            <div className="section-title"><span className="n">PLAY.</span><b>{t("me_play_title")}</b></div>
            <p className="muted small">{t("me_play_sub")}</p>
            <Link className="btn" href="/play">{t("me_play_btn")}</Link>
          </div>
        )}
        {q.hasImage && (
          <div className="card stack">
            <div className="section-title"><span className="n">PHOTO.</span><b>{t(q.imageOff ? "me_photo_is_text" : "me_photo_is_photo")}</b></div>
            {q.imageOff === "reports" && <p className="small" style={{ fontWeight: 700 }}>{t("me_photo_reported")}</p>}
            {q.imageOff === "admin" && <p className="small" style={{ fontWeight: 700 }}>{t("me_photo_admin")}</p>}
            <p className="muted small">
              {q.imageOff === "admin"
                ? t("me_photo_hidden_admin")
                : q.imageOff
                ? t("me_photo_hidden")
                : t("me_photo_hint")}
            </p>
            {q.imageOff !== "admin" && <button className="btn ghost small" disabled={switching} onClick={() => setPhoto(!!q.imageOff)}>
              {switching ? t("me_switching") : t(q.imageOff ? "me_to_photo" : "me_to_text")}
            </button>}
            <p className="muted small">{t("me_photo_after")}</p>
          </div>
        )}


        </>) : (<>
        <h2>{t("me_resp_title")}</h2>
        <div className="card stack">
          {d.total === 0 ? (
            <p className="muted">{t("me_resp_none")}</p>
          ) : (
            <>
              <p style={{ fontWeight: 700 }}>{t("me_resp_total", { n: d.total })}</p>
              <div className="stack">
                {d.options.map((o) => (
                  <div key={o.id} className={`opt ${o.isCorrect ? "correct" : ""}`} style={{ cursor: "default" }}>
                    <i className="bar" style={{ width: `${o.pct}%` }} />
                    <span className="nm">{o.name}{o.isCorrect ? t("me_real") : ""}</span>
                    <span className="small" style={{ fontWeight: 800 }}>{t("me_count", { pct: o.pct, n: o.count })}</span>
                  </div>
                ))}
              </div>
              <p className="muted small">
                {q.mostPicked === q.answer
                  ? t("me_rate_good", { p: q.correctRate })
                  : t("me_rate_bad", { name: q.mostPicked, p: q.correctRate })}
              </p>
            </>
          )}
          {/* 다른 폰·브라우저에서 다시 보기용 비밀 링크 (주인 링크). 퍼뜨리면 안 되니 복사할 때 경고 */}
          <div className="row owner-row">
            <span className="small">{t("me_owner_q")}</span>
            <button className="btn ghost small" style={{ width: "auto" }} onClick={() => (track("owner_link_copy"), copy(ownerUrl, t("me_owner_copied"), setOwnerNote))}>{t("me_owner_btn")}</button>
          </div>
          {ownerNote && <p className="small" style={{ color: "var(--accent)" }}>{ownerNote}</p>}
        </div>

        <div className="card paper stack" style={{ paddingBottom: 20 }}>
          <div className="section-title"><span className="n">SHARE.</span><b>{t("share_my_quiz")}</b></div>
          <p className="muted small">{t("me_share_sub")}</p>
          {/* 친구에게 보이는 모습을 공유 전에 확인. 펼치면 검은 바탕 안에 퀴즈 카드 */}
          <details className="quiz-peek">
            <summary onClick={e=>{if(!e.currentTarget.parentElement.open)track("quiz_preview_open",{quiz_id:q.id,format:quizFormat(q)})}}>{t("me_preview")}</summary>
            <div className="quiz-peek-body"><QuizCard quiz={q} /></div>
          </details>
          <ShareRow
            from="me"
            quiz={q}
            url={quizUrl}
            title={shareTitle(lang)}
            description={shareDescription(lang)}
            imageUrl={`${PUBLIC_SITE_URL}${shareImage(lang)}`}
          />
          {!q.playable && (
            <p className="muted small" style={{ color: "var(--paper-muted)" }}>
              {q.unlistedReason === "unverified"
                ? t("me_unl_unverified")
                : q.unlistedReason === "admin"
                ? t("me_unl_admin")
                : q.unlistedReason === "duplicate"
                ? t("me_unl_dup")
                : t("me_unl_consent")}
            </p>
          )}
        </div>

        {!me.firstGame?.started && (
          <div className="card stack">
            <div className="section-title"><span className="n">PLAY.</span><b>{t("me_play_title")}</b></div>
            <p className="muted small">{t("me_play_sub")}</p>
            <Link className="btn" href="/play">{t("me_play_btn")}</Link>
          </div>
        )}
        {q.hasImage && (
          <div className="card stack">
            <div className="section-title"><span className="n">PHOTO.</span><b>{t(q.imageOff ? "me_photo_is_text" : "me_photo_is_photo")}</b></div>
            {q.imageOff === "reports" && <p className="small" style={{ fontWeight: 700 }}>{t("me_photo_reported")}</p>}
            {q.imageOff === "admin" && <p className="small" style={{ fontWeight: 700 }}>{t("me_photo_admin")}</p>}
            <p className="muted small">
              {q.imageOff === "admin"
                ? t("me_photo_hidden_admin")
                : q.imageOff
                ? t("me_photo_hidden")
                : t("me_photo_hint")}
            </p>
            {q.imageOff !== "admin" && <button className="btn ghost small" disabled={switching} onClick={() => setPhoto(!!q.imageOff)}>
              {switching ? t("me_switching") : t(q.imageOff ? "me_to_photo" : "me_to_text")}
            </button>}
            <p className="muted small">{t("me_photo_after")}</p>
          </div>
        )}


        </>)}
        {me.firstGame?.started && <Link className="btn ghost" href="/play">{t("me_continue")}</Link>}
        <button className="link" onClick={del}>{t("me_delete")}</button>
      </main>
    </>
  );
}
