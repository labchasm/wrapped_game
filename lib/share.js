// 공개 공유 링크와 공유 제목의 단일 기준. 개인 이어보기 링크에는 적용하지 않는다.
export const PUBLIC_SITE_URL = "https://www.wrapped-game.com";
export const SHARE_TITLE = "내 연말결산 1위 아티스트 맞혀봐!";
export const SHARE_DESCRIPTION = "1위가 가려진 연말 결산을 보고 맞혀보세요";

export function quizShareUrl(id) {
  return `${PUBLIC_SITE_URL}/q/${encodeURIComponent(id)}`;
}

export function tagShareUrl(url, source, medium = "share") {
  const u = new URL(url);
  u.searchParams.set("utm_source", source);
  u.searchParams.set("utm_medium", medium);
  return u.toString();
}

export function shareIntentUrl(channel, url, title = SHARE_TITLE) {
  const endpoint = channel === "x" ? "https://x.com/intent/post" : "https://www.threads.com/intent/post";
  return `${endpoint}?text=${encodeURIComponent(title)}&url=${encodeURIComponent(tagShareUrl(url, channel))}`;
}

export function shareText(url, title = SHARE_TITLE) {
  return `${title}\n${url}`;
}
