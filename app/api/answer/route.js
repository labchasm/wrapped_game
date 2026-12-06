import { json, readJSON, route, currentOrNewPlayer } from "@/lib/http";
import { submitAnswer } from "@/lib/game";

export const POST = route(async (req) => {
  const body = await readJSON(req);
  const ok = (v) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
  if (!ok(body?.quizId) || !ok(body?.optionId)) return json({ error: "요청이 올바르지 않아요." }, 400);
  // 공유 링크는 업로드 없이도 풀 수 있게 익명 플레이어를 만듦
  const player = await currentOrNewPlayer();
  const res = await submitAnswer(player, { quizId: body.quizId, optionId: body.optionId, ms: Number(body.ms), route: body.route });
  if (res.error) return json({ error: res.error }, res.status);
  return json(res);
});
