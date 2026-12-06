// 확인한 결산 저장 + 내 퀴즈 생성 (1인 1퀴즈)
import { json, readJSON, route, currentOrNewPlayer } from "@/lib/http";
import { createSubmissionAndQuiz, sanitizeWrapped, validateWrapped } from "@/lib/quiz";
import { select, update } from "@/lib/store";

export const POST = route(async (req) => {
  const body = await readJSON(req);
  if (!body?.consentRequired) return json({ error: "필수 동의가 필요해요." }, 400);
  const wrapped = sanitizeWrapped(body.wrapped);
  const problem = validateWrapped(wrapped);
  if (problem) return json({ error: problem }, 400);
  const nickname = typeof body.nickname === "string" ? body.nickname.trim().replace(/^@+/, "").slice(0, 30) || null : null;

  const player = await currentOrNewPlayer({ nickname });
  const existing = await select("quizzes", { player_id: player.id });
  if (existing.length) return json({ error: "이미 내 퀴즈를 만들었어요. 다시 만들려면 내 퀴즈 화면에서 삭제해 주세요.", quizId: existing[0].id }, 409);
  if (nickname && nickname !== player.nickname) await update("players", { id: player.id }, { nickname });

  const quiz = await createSubmissionAndQuiz({
    player,
    wrapped,
    nickname,
    consentGame: !!body.consentGame,
    consentContent: !!body.consentContent,
  });
  return json({ quizId: quiz.id });
});
