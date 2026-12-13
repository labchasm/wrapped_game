// 브라우저용 fetch 도우미
import { LANG_COOKIE, translateError } from "./i18n.js";

// 지금 화면 언어 (proxy.js·언어 버튼이 쿠키에 적어 둠)
export const currentLang = () => (typeof document !== "undefined" && document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=(\\w+)`))?.[1]) || "ko";

export async function api(path, { method = "GET", body, form } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: form || (body ? JSON.stringify(body) : undefined),
    cache: "no-store",
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  // 서버 오류 문구는 한국어로 옴 → 영어 화면이면 영어로 바꿔서 줌 (lib/i18n.js 오류 목록)
  if (data?.error) data.error = translateError(currentLang(), data.error);
  return { ok: res.ok, status: res.status, data };
}

export const PLATFORM_LABEL = { Spotify: "Spotify", "Apple Music": "Apple Music", Melon: "Melon", "YouTube Music": "YouTube Music" };
export const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("ko-KR"));
