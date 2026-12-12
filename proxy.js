// 화면 언어 정하기 (한국어/영어)
// 1) 주소에 ?lang=en·ko 가 있으면 그 언어 (공유 링크용) → 쿠키에 기억
// 2) 없으면 쿠키 wg_lang 3) 쿠키도 없으면 휴대폰·브라우저 언어(한국어가 아니면 영어)
// 정한 언어는 요청 헤더 x-wg-lang 으로 화면(layout)에 넘기고, 쿠키로 브라우저에 남김
import { NextResponse } from "next/server";
import { LANG_COOKIE, langFromAccept, normLang } from "@/lib/i18n";

export function proxy(request) {
  const fromUrl = normLang(request.nextUrl.searchParams.get("lang"));
  const fromCookie = normLang(request.cookies.get(LANG_COOKIE)?.value);
  const lang = fromUrl || fromCookie || langFromAccept(request.headers.get("accept-language"));

  const headers = new Headers(request.headers);
  headers.set("x-wg-lang", lang);
  // 링크 미리보기(카톡·인스타 등)는 주소에 ?lang=en 이 있을 때만 영어 (미리보기 봇의 언어 설정에 휘둘리지 않게)
  headers.set("x-wg-lang-url", fromUrl || "");
  const res = NextResponse.next({ request: { headers } });
  if (lang !== fromCookie) res.cookies.set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
}

export const config = {
  // 화면 주소에만 (API·이미지·정적 파일 제외)
  matcher: ["/((?!api|_next|brand|fonts|examples|favicon.ico|icon.png|apple-icon.png|opengraph-image|.*\\.).*)"],
};
