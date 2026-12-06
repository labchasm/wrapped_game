// 공유 링크로 들어온 퀴즈 (정답 정보 없음). 이미 풀었으면 결과도 같이.
import { json, route, currentPlayer } from "@/lib/http";
import { publicQuiz } from "@/lib/quiz";
import { quizDistribution } from "@/lib/game";
import { select, selectOne } from "@/lib/store";

export const GET = route(async (_req, ctx) => {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "퀴즈를 찾을 수 없어요." }, 404);
  const quiz = await selectOne("quizzes", { id });
  if (!quiz) return json({ error: "퀴즈를 찾을 수 없어요." }, 404);
  const player = await currentPlayer();
  const options = await select("quiz_options", { quiz_id: id });
  const mine = player?.id === quiz.player_id;
  const prev = player && !mine ? await selectOne("answers", { player_id: player.id, quiz_id: id }) : null;
  return json({
    quiz: publicQuiz(quiz, options),
    mine,
    answered: prev ? { chosenId: prev.option_id, correct: prev.is_correct, distribution: await quizDistribution(id) } : null,
  });
});
