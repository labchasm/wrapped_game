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
import { PUBLIC_SITE_URL, SHARE_TITLE, SHARE_DESCRIPTION, quizShareUrl } from "@/lib/share";

export default function Me() {
  const router = useRouter();
  const [me, setMe] = useState(undefined);
  const [note, setNote] = useState("");
  const [ownerNote, setOwnerNote] = useState("");
  const [switching, setSwitching] = useState(false);
  const [isNew, setIsNew] = useState(false);
  useEffect(() => {
    api("/api/me").then((r)=>{setIsNew(new URLSearchParams(window.location.search).has("new"));setMe(r.data.player||null);const q=r.data.player?.myQuiz;if(r.ok&&q)track("my_quiz_view",{quiz_id:q.id,format:quizFormat(q),response_count:q.distribution?.total||0})});
    preloadKakao();
  }, []);

  if (me === undefined) return <><Top /><main className="page"><p className="muted">불러오는 중…</p></main></>;
  const q = me?.myQuiz;
  if (!q) {
    return (
      <>
        <Top />
        <main className="page">
          <h2>아직 내 퀴즈가 없어요</h2>
          <p className="muted">다른 브라우저(인스타 앱 등)에서 만들었다면, 그때 저장한 ‘이어보기 링크’를 열어주세요.</p>
          <Link className="btn" href="/upload">내 결산 올리기</Link>
        </main>
      </>
    );
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const quizUrl = quizShareUrl(q.id);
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
    if (!confirm("내 결산, 내 퀴즈, 받은 응답, 게임 기록이 모두 삭제돼요. 되돌릴 수 없어요. 삭제할까요?")) return;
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
            <h2>내 퀴즈가 만들어졌어요!</h2>
            <p className="muted small" style={{ marginTop: -6 }}>친구들에게 보내서 내 올해 1위를 맞혀보게 하세요.</p>
          </>
        ) : (
          <Hero className="compact" label="MY QUIZ" title={<>Who knows<br />my no.1?</>} art="megaphone" />
        )}
        {isNew ? (<>
        <div className="card paper stack" style={{ paddingBottom: 20 }}>
          <div className="section-title"><span className="n">SHARE.</span><b>내 퀴즈 공유하기</b></div>
          <p className="muted small">친구들이 내 올해 1위 아티스트를 맞혀볼 수 있게 퀴즈 링크를 보내요.</p>
          {/* 친구에게 보이는 모습을 공유 전에 확인. 펼치면 검은 바탕 안에 퀴즈 카드 */}
          <details className="quiz-peek">
            <summary onClick={e=>{if(!e.currentTarget.parentElement.open)track("quiz_preview_open",{quiz_id:q.id,format:quizFormat(q)})}}>친구에게 보이는 내 퀴즈 미리보기</summary>
            <div className="quiz-peek-body"><QuizCard quiz={q} /></div>
          </details>
          <ShareRow
            from="me"
            quiz={q}
            url={quizUrl}
            title={SHARE_TITLE}
            description={SHARE_DESCRIPTION}
            imageUrl={`${PUBLIC_SITE_URL}/brand/shared-quiz.png`}
          />
          {!q.playable && (
            <p className="muted small" style={{ color: "var(--paper-muted)" }}>
              {q.unlistedReason === "unverified"
                ? "직접 입력한 아티스트 중 애플 뮤직에서 찾지 못한 이름이 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요."
                : q.unlistedReason === "admin"
                ? "운영자가 확인하는 동안 일반 게임에서 잠시 뺐어요. 링크로 들어온 사람은 풀 수 있어요."
                : q.unlistedReason === "duplicate"
                ? "같은 결산이 이미 올라와 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요."
                : "일반 게임 출제에 동의하지 않아서, 링크로 들어온 사람만 풀 수 있어요."}
            </p>
          )}
        </div>

        <h2>내 퀴즈 응답 결과</h2>
        <div className="card stack">
          {d.total === 0 ? (
            <p className="muted">아직 아무도 풀지 않았어요. 퀴즈를 공유해 보세요!</p>
          ) : (
            <>
              <p style={{ fontWeight: 700 }}>총 {d.total}명이 내 음악 취향을 맞히는 데 참여했어요.</p>
              <div className="stack">
                {d.options.map((o) => (
                  <div key={o.id} className={`opt ${o.isCorrect ? "correct" : ""}`} style={{ cursor: "default" }}>
                    <i className="bar" style={{ width: `${o.pct}%` }} />
                    <span className="nm">{o.name}{o.isCorrect ? " (실제 1위)" : ""}</span>
                    <span className="small" style={{ fontWeight: 800 }}>{o.pct}% · {o.count}명</span>
                  </div>
                ))}
              </div>
              <p className="muted small">
                {q.mostPicked === q.answer
                  ? `${q.correctRate}%가 내 1위를 맞혔어요. 취향이 잘 드러나는 편이네요!`
                  : `사람들은 내가 ${q.mostPicked}을(를) 가장 많이 들었을 거라고 생각했어요. 실제 1위를 맞힌 사람은 ${q.correctRate}%뿐이에요!`}
              </p>
            </>
          )}
          {/* 다른 폰·브라우저에서 다시 보기용 비밀 링크 (주인 링크). 퍼뜨리면 안 되니 복사할 때 경고 */}
          <div className="row owner-row">
            <span className="small">퀴즈 결과 나중에 다시 보려면?</span>
            <button className="btn ghost small" style={{ width: "auto" }} onClick={() => (track("owner_link_copy"), copy(ownerUrl, "복사했어요. 나만 보는 곳에 보관하세요. 이 링크를 연 사람은 내 기록을 지울 수도 있어요.", setOwnerNote))}>링크 복사하기</button>
          </div>
          {ownerNote && <p className="small" style={{ color: "var(--accent)" }}>{ownerNote}</p>}
        </div>

        {!me.firstGame?.started && (
          <div className="card stack">
            <div className="section-title"><span className="n">PLAY.</span><b>다른 리스너의 1위도 맞혀볼래요?</b></div>
            <p className="muted small">5문제를 풀면 내 음악 취향 추리력 순위도 알려드려요.</p>
            <Link className="btn" href="/play">다른 사람 퀴즈 풀기</Link>
          </div>
        )}
        {q.hasImage && (
          <div className="card stack">
            <div className="section-title"><span className="n">PHOTO.</span><b>{q.imageOff ? "지금은 글자로 출제돼요" : "지금은 사진으로 출제돼요"}</b></div>
            {q.imageOff === "reports" && <p className="small" style={{ fontWeight: 700 }}>사진에서 1위가 보인다는 신고가 있어서 글자 단서로 바꿔 뒀어요.</p>}
            {q.imageOff === "admin" && <p className="small" style={{ fontWeight: 700 }}>사진에서 1위가 보여서 운영자가 글자 단서로 바꿔 뒀어요.</p>}
            <p className="muted small">
              {q.imageOff === "admin"
                ? "결산 사진은 숨겨 뒀어요."
                : q.imageOff
                ? "결산 사진은 숨겨 뒀어요. 다시 사진으로 바꿀 수 있어요."
                : "정답이 제대로 가려지지 않았다면, 사진 대신 글자로 문제를 낼 수 있어요."}
            </p>
            {q.imageOff !== "admin" && <button className="btn ghost small" disabled={switching} onClick={() => setPhoto(!!q.imageOff)}>
              {switching ? "바꾸는 중…" : q.imageOff ? "다시 사진으로 내기" : "사진 대신 글자로 내기"}
            </button>}
            <p className="muted small">바뀐 퀴즈는 위의 미리보기에서 확인할 수 있어요. 스토리 이미지는 새로 만들면 반영돼요.</p>
          </div>
        )}


        </>) : (<>
        <h2>내 퀴즈 응답 결과</h2>
        <div className="card stack">
          {d.total === 0 ? (
            <p className="muted">아직 아무도 풀지 않았어요. 퀴즈를 공유해 보세요!</p>
          ) : (
            <>
              <p style={{ fontWeight: 700 }}>총 {d.total}명이 내 음악 취향을 맞히는 데 참여했어요.</p>
              <div className="stack">
                {d.options.map((o) => (
                  <div key={o.id} className={`opt ${o.isCorrect ? "correct" : ""}`} style={{ cursor: "default" }}>
                    <i className="bar" style={{ width: `${o.pct}%` }} />
                    <span className="nm">{o.name}{o.isCorrect ? " (실제 1위)" : ""}</span>
                    <span className="small" style={{ fontWeight: 800 }}>{o.pct}% · {o.count}명</span>
                  </div>
                ))}
              </div>
              <p className="muted small">
                {q.mostPicked === q.answer
                  ? `${q.correctRate}%가 내 1위를 맞혔어요. 취향이 잘 드러나는 편이네요!`
                  : `사람들은 내가 ${q.mostPicked}을(를) 가장 많이 들었을 거라고 생각했어요. 실제 1위를 맞힌 사람은 ${q.correctRate}%뿐이에요!`}
              </p>
            </>
          )}
          {/* 다른 폰·브라우저에서 다시 보기용 비밀 링크 (주인 링크). 퍼뜨리면 안 되니 복사할 때 경고 */}
          <div className="row owner-row">
            <span className="small">퀴즈 결과 나중에 다시 보려면?</span>
            <button className="btn ghost small" style={{ width: "auto" }} onClick={() => (track("owner_link_copy"), copy(ownerUrl, "복사했어요. 나만 보는 곳에 보관하세요. 이 링크를 연 사람은 내 기록을 지울 수도 있어요.", setOwnerNote))}>링크 복사하기</button>
          </div>
          {ownerNote && <p className="small" style={{ color: "var(--accent)" }}>{ownerNote}</p>}
        </div>

        <div className="card paper stack" style={{ paddingBottom: 20 }}>
          <div className="section-title"><span className="n">SHARE.</span><b>내 퀴즈 공유하기</b></div>
          <p className="muted small">친구들이 내 올해 1위 아티스트를 맞혀볼 수 있게 퀴즈 링크를 보내요.</p>
          {/* 친구에게 보이는 모습을 공유 전에 확인. 펼치면 검은 바탕 안에 퀴즈 카드 */}
          <details className="quiz-peek">
            <summary onClick={e=>{if(!e.currentTarget.parentElement.open)track("quiz_preview_open",{quiz_id:q.id,format:quizFormat(q)})}}>친구에게 보이는 내 퀴즈 미리보기</summary>
            <div className="quiz-peek-body"><QuizCard quiz={q} /></div>
          </details>
          <ShareRow
            from="me"
            quiz={q}
            url={quizUrl}
            title={SHARE_TITLE}
            description={SHARE_DESCRIPTION}
            imageUrl={`${PUBLIC_SITE_URL}/brand/shared-quiz.png`}
          />
          {!q.playable && (
            <p className="muted small" style={{ color: "var(--paper-muted)" }}>
              {q.unlistedReason === "unverified"
                ? "직접 입력한 아티스트 중 애플 뮤직에서 찾지 못한 이름이 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요."
                : q.unlistedReason === "admin"
                ? "운영자가 확인하는 동안 일반 게임에서 잠시 뺐어요. 링크로 들어온 사람은 풀 수 있어요."
                : q.unlistedReason === "duplicate"
                ? "같은 결산이 이미 올라와 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요."
                : "일반 게임 출제에 동의하지 않아서, 링크로 들어온 사람만 풀 수 있어요."}
            </p>
          )}
        </div>

        {!me.firstGame?.started && (
          <div className="card stack">
            <div className="section-title"><span className="n">PLAY.</span><b>다른 리스너의 1위도 맞혀볼래요?</b></div>
            <p className="muted small">5문제를 풀면 내 음악 취향 추리력 순위도 알려드려요.</p>
            <Link className="btn" href="/play">다른 사람 퀴즈 풀기</Link>
          </div>
        )}
        {q.hasImage && (
          <div className="card stack">
            <div className="section-title"><span className="n">PHOTO.</span><b>{q.imageOff ? "지금은 글자로 출제돼요" : "지금은 사진으로 출제돼요"}</b></div>
            {q.imageOff === "reports" && <p className="small" style={{ fontWeight: 700 }}>사진에서 1위가 보인다는 신고가 있어서 글자 단서로 바꿔 뒀어요.</p>}
            {q.imageOff === "admin" && <p className="small" style={{ fontWeight: 700 }}>사진에서 1위가 보여서 운영자가 글자 단서로 바꿔 뒀어요.</p>}
            <p className="muted small">
              {q.imageOff === "admin"
                ? "결산 사진은 숨겨 뒀어요."
                : q.imageOff
                ? "결산 사진은 숨겨 뒀어요. 다시 사진으로 바꿀 수 있어요."
                : "정답이 제대로 가려지지 않았다면, 사진 대신 글자로 문제를 낼 수 있어요."}
            </p>
            {q.imageOff !== "admin" && <button className="btn ghost small" disabled={switching} onClick={() => setPhoto(!!q.imageOff)}>
              {switching ? "바꾸는 중…" : q.imageOff ? "다시 사진으로 내기" : "사진 대신 글자로 내기"}
            </button>}
            <p className="muted small">바뀐 퀴즈는 위의 미리보기에서 확인할 수 있어요. 스토리 이미지는 새로 만들면 반영돼요.</p>
          </div>
        )}


        </>)}
        {me.firstGame?.started && <Link className="btn ghost" href="/play">게임 계속하기</Link>}
        <button className="link" onClick={del}>내 데이터 삭제하기</button>
      </main>
    </>
  );
}
