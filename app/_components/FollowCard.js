"use client";
// 랩캐즘 인스타 팔로우 카드 — 매거진 표지 느낌의 흰 페이퍼 블록. 화면 아래쪽에 둠
// 인스타 앱 안 브라우저에서는 instagram.com 링크를 앱이 가로채 프로필로 바로 열어 줌
import { track } from "@/lib/track";

export const INSTAGRAM_URL = "https://www.instagram.com/lab_chasm/";
const TAGS = ["DATA", "SCENE", "INSIGHT", "CREDIT", "WIKI"];

export default function FollowCard({ from }) {
  return (
    <section className="paper follow-card">
      <div className="follow-mast">
        <span className="brand"><span className="logo-box"><img src="/brand/logo.svg" alt="" width={20} height={20} /></span>LAB CHASM</span>
        <span className="follow-id">@lab_chasm</span>
      </div>
      <p className="label">SUB-GENRE SCENE ARCHIVE</p>
      <h2 className="follow-title">씬을 깊게,<br />음악을 넓게</h2>
      <ul className="follow-tags">{TAGS.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="muted small">랩캐즘 팔로워 연말 결산 콘텐츠도 준비 중이에요.</p>
      <a className="btn follow-btn" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("follow_click", { from })}>
        랩캐즘 팔로우하기 <span aria-hidden>↗</span>
      </a>
    </section>
  );
}
