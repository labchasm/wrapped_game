"use client";
// 랩캐즘 인스타 팔로우 카드. 메인 버튼보다 눈에 덜 띄게, 화면 아래쪽에 둠
// 인스타 앱 안 브라우저에서는 instagram.com 링크를 앱이 가로채 프로필로 바로 열어 줌
import { track } from "@/lib/track";

export const INSTAGRAM_URL = "https://www.instagram.com/lab_chasm/";

export default function FollowCard({ from }) {
  return (
    <div className="follow-card">
      <div className="follow-text">
        <p className="follow-head">FOLLOW <span>@LAB_CHASM</span></p>
        <p className="muted small">랩캐즘 팔로워 연말 결산 콘텐츠를 만들 예정이에요.</p>
      </div>
      <a className="btn white small" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("follow_click", { from })}>
        랩캐즘 팔로우하기
      </a>
    </div>
  );
}
