import Link from "next/link";

// 로고는 가이드대로 색·비율을 바꾸지 않음 → 검정 심볼을 흰 정사각 프레임에 넣어 어두운 배경에서도 원색 유지
export default function Top({ right }) {
  return (
    <div className="top">
      <Link href="/" className="brand">
        <span className="logo-box"><img src="/brand/logo.svg" alt="" width={20} height={20} /></span>
        LAB CHASM
      </Link>
      <span>{right ?? "GUESS MY NO.1."}</span>
    </div>
  );
}
