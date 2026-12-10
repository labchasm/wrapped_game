"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import Hero from "../_components/Hero";
import QuizCard from "../_components/QuizCard";
import { track } from "@/lib/track";
import { api } from "@/lib/client";
import { postStory, storyNote } from "../_components/story";

export default function Me() {
  const router = useRouter();
  const [me, setMe] = useState(undefined);
  const [note, setNote] = useState("");
  const [ownerNote, setOwnerNote] = useState("");
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    api("/api/me").then((r) => setMe(r.data.player || null));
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
  const quizUrl = `${origin}/q/${q.id}`;
  const ownerUrl = `${origin}/r/${me.secret}`;
  const copy = async (text, msg, set = setNote) => {
    await navigator.clipboard?.writeText(text).catch(() => {});
    set(msg);
  };
  const story = async () => {
    const r = await postStory(q, quizUrl);
    track("story_make", { result: String(r.result || ""), from: "me" });
    setNote(storyNote(r));
  };
  // 사진 문제 ↔ 글자형 바꾸기 (사진은 지우지 않고 숨기기만)
  const setPhoto = async (photo) => {
    setSwitching(true);
    const r = await api("/api/me", { method: "PATCH", body: { photo } });
    setSwitching(false);
    if (r.ok) setMe(r.data.player);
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
        <Hero label="MY QUIZ" title={<>Who<br />knows<br />my no.1?</>} art="megaphone" />
        <h2>내 퀴즈 응답 결과</h2>
        {d.total === 0 ? (
          <p className="muted">아직 아무도 풀지 않았어요. 퀴즈를 공유해 보세요!</p>
        ) : (
          <div className="card stack">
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
          </div>
        )}

        <div className="card paper stack" style={{ paddingBottom: 20 }}>
          <div className="section-title"><span className="n">SHARE.</span><b>내 퀴즈 공유하기</b></div>
          <button className="btn" onClick={story}>스토리용 이미지 만들기</button>
          <button className="btn" style={{ background: "var(--black)", borderColor: "var(--black)", color: "#fff", boxShadow: "none" }} onClick={() => (track("link_copy"), copy(quizUrl, "퀴즈 링크를 복사했어요!"))}>퀴즈 링크 복사</button>
          {note && <p className="small" style={{ color: "var(--black)", fontWeight: 700 }}>{note}</p>}
          {!q.playable && (
            <p className="muted small" style={{ color: "var(--paper-muted)" }}>
              {q.unlistedReason === "unverified"
                ? "직접 입력한 아티스트 중 애플 뮤직에서 찾지 못한 이름이 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요."
                : q.unlistedReason === "duplicate"
                ? "같은 결산이 이미 올라와 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요."
                : "일반 게임 출제에 동의하지 않아서, 링크로 들어온 사람만 풀 수 있어요."}
            </p>
          )}
        </div>

        {q.hasImage && (
          <div className="card stack">
            <div className="section-title"><span className="n">PHOTO.</span><b>{q.imageOff ? "지금은 글자 단서로 나가요" : "지금은 결산 사진으로 나가요"}</b></div>
            {q.imageOff === "reports" && <p className="small" style={{ fontWeight: 700 }}>사진에서 1위가 보인다는 신고가 있어서 글자 단서로 바꿔 뒀어요.</p>}
            <p className="muted small">
              {q.imageOff
                ? "결산 사진은 숨겨 뒀어요. 다시 사진으로 바꿀 수 있어요."
                : "사진에서 1위가 제대로 안 가려졌거나 잘못 읽혔다면, 사진 대신 2위 이하 아티스트·곡 같은 글자 단서로 낼 수 있어요."}
            </p>
            <button className="btn ghost small" disabled={switching} onClick={() => setPhoto(!!q.imageOff)}>
              {switching ? "바꾸는 중…" : q.imageOff ? "다시 사진으로 내기" : "사진 대신 글자로 내기"}
            </button>
            <p className="muted small">바뀐 모습은 아래 ‘다른 사람에게 보이는 내 퀴즈 미리보기’에서 볼 수 있어요. 스토리 이미지는 새로 만들어야 바뀌어요.</p>
          </div>
        )}

        {/* 다른 브라우저에서 이어보기용 비밀 링크. 퀴즈 링크와 헷갈리지 않게 접어 둠 */}
        <details className="card">
          <summary className="muted small" style={{ cursor: "pointer" }}>다른 폰·브라우저에서 이어보기 링크</summary>
          <div className="stack" style={{ marginTop: 12 }}>
            <p className="error" style={{ fontSize: 13 }}>⚠ 나만 보관하세요. 이 링크를 연 사람은 내 기록을 그대로 가져가고 삭제까지 할 수 있어요. 스토리에 올리는 건 위의 ‘퀴즈 링크’예요.</p>
            <p className="muted small">인스타 앱 안에서 만든 기록은 사파리·크롬에서 안 보일 수 있어요. 이 링크를 열면 어디서든 내 퀴즈와 점수를 이어볼 수 있어요.</p>
            <button className="btn ghost small" onClick={() => (track("owner_link_copy"), copy(ownerUrl, "복사했어요. 메모장 등 나만 보는 곳에 보관해 주세요.", setOwnerNote))}>이어보기 링크 복사</button>
            {ownerNote && <p className="small" style={{ color: "var(--accent)" }}>{ownerNote}</p>}
          </div>
        </details>

        <details className="card">
          <summary className="muted small" style={{ cursor: "pointer" }}>다른 사람에게 보이는 내 퀴즈 미리보기</summary>
          <div style={{ marginTop: 12 }}><QuizCard quiz={q} /></div>
        </details>

        <Link className="btn ghost" href="/play">게임 계속하기</Link>
        <button className="link" onClick={del}>내 데이터 삭제하기</button>
      </main>
    </>
  );
}
