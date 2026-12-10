import SharedQuiz from "./SharedQuiz";
import { selectOne } from "@/lib/store";

// 친구 퀴즈 링크 미리보기: 만든 사람 닉네임을 제목에 (정답·단서는 넣지 않음)
export async function generateMetadata({ params }) {
  const { id } = await params;
  let nickname = null;
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    try {
      nickname = (await selectOne("quizzes", { id }, "nickname"))?.nickname || null;
    } catch {
      // DB가 잠깐 안 돼도 화면은 떠야 하니 기본 문구로
    }
  }
  const title = nickname ? `@${nickname} 님의 올해 1위 아티스트 맞춰봐!` : "내 올해 1위 아티스트 맞춰봐!";
  const description = "2위 이하 기록만 보고 4지선다로 맞혀보세요. GUESS MY NO.1. — LAB CHASM";
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "GUESS MY NO.1.", locale: "ko_KR", title, description, url: `/q/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page({ params }) {
  const { id } = await params;
  return <SharedQuiz id={id} />;
}
