import { json, route, currentPlayer } from "@/lib/http";
import { playerSummary } from "@/lib/game";
import { insert, remove, select } from "@/lib/store";
import { removeQuizImage } from "@/lib/images";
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
  const mine = await select("quizzes", { player_id: player.id }, "clues");
  await Promise.all(mine.map((q) => q.clues?.image?.url && removeQuizImage(q.clues.image.url).catch(() => {})));
  await remove("players", { id: player.id });
  (await cookies()).delete(COOKIE);
  // 누가 지웠는지는 남기지 않고, 삭제가 있었다는 것만 기록
  await insert("events", { player_id: null, name: "data_delete", props: {} }).catch(() => {});
  return json({ ok: true });
});
