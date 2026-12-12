// 공개 공유 링크와 공유 제목의 단일 기준. 개인 이어보기 링크에는 적용하지 않는다.
export const PUBLIC_SITE_URL = "https://www.wrapped-game.com";
// 공유 문구는 lib/i18n.js 의 share_title·share_desc (한국어 기본)
import { t } from "./i18n.js";
export const SHARE_TITLE = t("ko", "share_title");
export const SHARE_DESCRIPTION = t("ko", "share_desc");
export const shareTitle = (lang) => t(lang, "share_title");
export const shareDescription = (lang) => t(lang, "share_desc");
// 영어 링크 미리보기 이미지 (한국어는 app/q/[id]/opengraph-image.png · public/brand/shared-quiz.png)
export const shareImage = (lang) => `/brand/${lang === "en" ? "shared-quiz-en" : "shared-quiz"}.png`;

// 영어로 공유하면 링크에 ?lang=en 을 붙여 받는 사람도 영어로 보게 함
export function quizShareUrl(id, lang = "ko") {
  return `${PUBLIC_SITE_URL}/q/${encodeURIComponent(id)}${lang === "en" ? "?lang=en" : ""}`;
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
