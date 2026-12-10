import "./globals.css";

export const metadata = {
  title: "GUESS MY NO.1. STATS — LAB CHASM",
  robots: { index: false, follow: false }, // 검색엔진에 안 나오게
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#101010" };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        <div className="frame">{children}</div>
      </body>
    </html>
  );
}
