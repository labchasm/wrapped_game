import SharedQuiz from "./SharedQuiz";
import { SHARE_TITLE, SHARE_DESCRIPTION, quizShareUrl } from "@/lib/share";

// 공유 미리보기에는 공통 제목만 사용하며 정답·단서는 넣지 않음.
export async function generateMetadata({ params }) {
  const { id } = await params;
  const title = SHARE_TITLE;
  const description = SHARE_DESCRIPTION;
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "GUESS MY NO.1.", locale: "ko_KR", title, description, url: quizShareUrl(id) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page({ params }) {
  const { id } = await params;
  return <SharedQuiz id={id} />;
}
