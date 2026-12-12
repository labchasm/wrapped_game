import Link from "next/link";

// 공식 흰색 워드마크의 원본 비율 유지
export default function Top({ right }) {
  return (
    <div className="top">
      <Link href="/" className="brand">
        <img className="brand-wordmark" src="/brand/wordmark-white.svg" alt="LAB CHASM" width={133} height={21} />
      </Link>
      <span>{right ?? "GUESS MY NO.1."}</span>
    </div>
  );
}
