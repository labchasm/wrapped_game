// 맛보기: 결산을 올리지 않은 사람에게 다른 사람 문제 하나 (공유 링크 → "다른 사람 1위 더 맞혀보기")
import { json, route, currentOrNewPlayer } from "@/lib/http";
import { tasteQuestion, TASTE_MAX_ANSWERS } from "@/lib/game";
import { select } from "@/lib/store";

export const GET = route(async () => {
  const player = await currentOrNewPlayer();
  const [mine, answers] = await Promise.all([
    select("quizzes", { player_id: player.id }, "id"),
    select("answers", { player_id: player.id }, "quiz_id"),
  ]);
  // 이미 결산을 올린 사람은 일반 게임으로
  if (mine.length) return json({ mode: "player" });
  if (answers.length >= TASTE_MAX_ANSWERS) return json({ mode: "limit" });
  return json(await tasteQuestion(player));
});
