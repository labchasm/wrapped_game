import SharedQuiz from "./SharedQuiz";
import { shareTitle, shareDescription, shareImage, quizShareUrl } from "@/lib/share";
import { normLang } from "@/lib/i18n";

// 공유 미리보기에는 공통 제목만 사용하며 정답·단서는 넣지 않음.
// 주소에 ?lang=en 이 있으면 영어 미리보기(문구·이미지), 없으면 한국어(app/q/[id]/opengraph-image.png)
export async function generateMetadata({ params, searchParams }) {
  const { id } = await params;
  const lang = normLang((await searchParams)?.lang) || "ko";
  const title = shareTitle(lang);
  const description = shareDescription(lang);
  const en = lang === "en";
  const images = en ? [{ url: shareImage("en"), width: 1200, height: 630 }] : undefined;
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "GUESS MY NO.1.", locale: en ? "en_US" : "ko_KR", title, description, url: quizShareUrl(id, lang), ...(images ? { images } : {}) },
    twitter: { card: "summary_large_image", title, description, ...(images ? { images: [images[0].url] } : {}) },
  };
}

export default async function Page({ params }) {
  const { id } = await params;
  return <SharedQuiz id={id} />;
}
