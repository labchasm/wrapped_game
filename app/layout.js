import "./globals.css";
import Track from "./_components/Track";

export const metadata = {
  title: "GUESS MY NO.1. — LAB CHASM",
  description: "내가 올해 가장 많이 들은 아티스트, 다른 사람이 맞힐 수 있을까?",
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
