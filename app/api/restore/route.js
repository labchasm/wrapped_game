// 소유자 비밀 링크로 다른 브라우저(인스타 인앱 ↔ 사파리)에서도 내 기록을 이어보기
import { json, readJSON, route, rememberPlayer } from "@/lib/http";
import { findPlayer } from "@/lib/game";

export const POST = route(async (req) => {
  const body = await readJSON(req);
  const player = await findPlayer(body?.secret);
  if (!player) return json({ error: "링크가 올바르지 않거나 삭제된 기록이에요." }, 404);
  await rememberPlayer(player);
  return json({ ok: true });
});
