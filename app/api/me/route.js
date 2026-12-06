import { json, route, currentPlayer } from "@/lib/http";
import { playerSummary } from "@/lib/game";
import { remove } from "@/lib/store";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/game";

export const GET = route(async () => {
  const player = await currentPlayer();
  if (!player) return json({ player: null });
  return json({ player: await playerSummary(player) });
});

// 내 데이터 전부 삭제 (결산, 퀴즈, 내 퀴즈에 달린 응답, 내 응답, 게임 기록)
export const DELETE = route(async () => {
  const player = await currentPlayer();
  if (!player) return json({ ok: true });
  await remove("players", { id: player.id });
  (await cookies()).delete(COOKIE);
  return json({ ok: true });
});
