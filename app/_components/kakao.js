// 카카오톡으로 퀴즈 링크 보내기 (브라우저 전용)
// - 카카오 JavaScript 키(NEXT_PUBLIC_KAKAO_JS_KEY)가 있으면: 카카오 공식 공유 → 카톡이 바로 열리고 "퀴즈 풀러 가기" 버튼 달린 카드로 감
// - 키가 없거나 SDK를 못 불러오면: 폰 공유창(거기서 카카오톡 고르기) → 공유창도 없으면 링크 복사
// 키는 Kakao Developers 앱의 "JavaScript 키" (브라우저에 보여도 되는 키. 등록한 도메인에서만 동작)
import { shareText } from "../../lib/share.js";
import { t } from "../../lib/i18n.js";

const KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || "";
const SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js";

let loading = null;

// 화면을 열 때 미리 불러 둠 (버튼 누른 뒤에 불러오면 PC에서 팝업이 막힐 수 있음)
export function preloadKakao() {
  if (!KEY || typeof window === "undefined") return Promise.resolve(null);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const ready = () => {
      try {
        if (!window.Kakao.isInitialized()) window.Kakao.init(KEY);
        resolve(window.Kakao);
      } catch {
        resolve(null);
      }
    };
    if (window.Kakao) return ready();
    const s = document.createElement("script");
    s.src = SDK;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onload = ready;
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return loading;
}

// 결과: "kakao"(카톡 열림) | "shared"(공유창) | "cancelled" | "copied" | "failed"
export async function shareKakao({ url, title, description, imageUrl, lang = "ko" }) {
  // 공유 문구에는 앞뒤 공백이나 줄바꿈을 남기지 않는다.
  title = title.trim();
  const Kakao = KEY ? window.Kakao?.Share ? window.Kakao : await preloadKakao() : null;
  if (Kakao?.Share) {
    try {
      const link = { mobileWebUrl: url, webUrl: url };
      Kakao.Share.sendDefault({
        objectType: "feed",
        content: { title, description, imageUrl, imageWidth: 1200, imageHeight: 630, link },
        buttons: [{ title: t(lang, "kk_button"), link }],
      });
      return "kakao";
    } catch {
      // 아래 공유창으로
    }
  }
  if (navigator.share) {
    try {
      // 문구와 URL은 별도 필드로 전달. 중복 title은 보내지 않는다.
      // 최종 줄바꿈은 공유 대상 앱/OS가 결정할 수 있다.
      await navigator.share({ text: title, url });
      return "shared";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelled";
    }
  }
  const ok = await navigator.clipboard?.writeText(shareText(url, title)).then(() => true, () => false);
  return ok ? "copied" : "failed";
}

export function kakaoNote(result, lang = "ko") {
  if (result === "shared") return t(lang, "kk_shared");
  if (result === "copied") return t(lang, "kk_copied");
  if (result === "failed") return t(lang, "kk_failed");
  return "";
}
