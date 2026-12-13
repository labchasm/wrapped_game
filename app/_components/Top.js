import Link from "next/link";
import { LangSwitch } from "./Lang";

// 공식 흰색 워드마크의 원본 비율 유지. 오른쪽: 화면 표시(STEP 등) + 언어 버튼(KO | EN)
export default function Top({ right }) {
  return (
    <div className="top">
      <Link href="/" className="brand">
        <img className="brand-wordmark" src="/brand/wordmark-white.svg" alt="LAB CHASM" width={133} height={21} />
      </Link>
      <div className="top-right">
        {right && <span className="top-label">{right}</span>}
        <LangSwitch />
      </div>
    </div>
  );
}
