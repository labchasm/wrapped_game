import "./globals.css";
import Track from "./_components/Track";

const title = "GUESS MY NO.1. — LAB CHASM";
const description = "내가 올해 가장 많이 들은 아티스트, 다른 사람이 맞힐 수 있을까?";

// 링크 미리보기(카톡·인스타 등). 이미지는 app/opengraph-image.png, 친구 퀴즈는 app/q/[id]/opengraph-image.png
// 아이콘은 app/favicon.ico · icon.png · apple-icon.png (원본: scripts/share-images/)
export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://wrapped-game-nu.vercel.app"),
  title,
  description,
  openGraph: { type: "website", siteName: "GUESS MY NO.1.", locale: "ko_KR", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#101010" };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        <div className="frame">{children}</div>
        <Track />
      </body>
    </html>
  );
}
