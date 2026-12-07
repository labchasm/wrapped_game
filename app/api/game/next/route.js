import { json, route, currentPlayer } from "@/lib/http";
import { nextQuestion } from "@/lib/game";
import { select } from "@/lib/store";

export const GET = route(async () => {
  const player = await currentPlayer();
  if (!player) return json({ error: "먼저 내 결산을 올려주세요.", needUpload: true }, 401);
  const mine = await select("quizzes", { player_id: player.id }, "id");
  if (!mine.length) return json({ error: "먼저 내 결산을 올려주세요.", needUpload: true }, 401);
  return json(await nextQuestion(player));
});
