import "./globals.css";
import { headers } from "next/headers";
import Script from "next/script";
import Track from "./_components/Track";
import { LangProvider } from "./_components/Lang";
import { PUBLIC_SITE_URL } from "@/lib/share";
import { normLang, t, DEFAULT_LANG } from "@/lib/i18n";

const title = "GUESS MY NO.1. — LAB CHASM";
const gaId = process.env.NEXT_PUBLIC_GA_ID;
const validGaId = typeof gaId === "string" && /^G-[A-Z0-9]+$/.test(gaId) ? gaId : null;

// 링크 미리보기(카톡·인스타 등). 이미지는 public/brand/og-home.png(한국어)·og-home-en.png(영어)
// 친구 퀴즈는 app/q/[id]/page.js 에서 따로 정함. 아이콘은 app/favicon.ico · icon.png · apple-icon.png (원본: scripts/share-images/)
// 미리보기는 주소에 ?lang=en 이 있을 때만 영어 (proxy.js 의 x-wg-lang-url)
export async function generateMetadata() {
  const h = await headers();
  const lang = normLang(h.get("x-wg-lang-url")) || DEFAULT_LANG;
  const description = t(lang, "meta_desc");
  const en = lang === "en";
  const image = en ? "/brand/og-home-en.png" : "/brand/og-home.png";
  return {
    metadataBase: new URL(PUBLIC_SITE_URL),
    title,
    description,
    openGraph: { type: "website", siteName: "GUESS MY NO.1.", locale: en ? "en_US" : "ko_KR", title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#101010" };

export default async function RootLayout({ children }) {
  const lang = normLang((await headers()).get("x-wg-lang")) || DEFAULT_LANG;
  return (
    <html lang={lang}>
      <body>
        {validGaId && <>
          <Script id="ga4-init" strategy="beforeInteractive">{`
            window.dataLayer = window.dataLayer || [];
            window.gtag = function(){ window.dataLayer.push(arguments); };
            window.gtag('js', new Date());
            window.gtag('config', '${validGaId}', { send_page_view: false, debug_mode: location.hostname === 'localhost' || location.hostname === '127.0.0.1', page_location: location.origin + '/', page_referrer: '' });
          `}</Script>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${validGaId}`} strategy="afterInteractive" />
        </>}
        <LangProvider lang={lang}>
          <div className="frame">{children}</div>
        </LangProvider>
        <Track />
      </body>
    </html>
  );
}
