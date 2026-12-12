import { json, readJSON, route, currentPlayer } from "@/lib/http";
import { playerSummary } from "@/lib/game";
import { insert, remove, select, update } from "@/lib/store";
import { removeQuizImage } from "@/lib/images";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/game";

export const GET = route(async () => {
  const player = await currentPlayer();
  if (!player) return json({ player: null });
  return json({ player: await playerSummary(player) });
});

// 내 퀴즈를 사진 문제 ↔ 글자형으로 바꾸기. body: { photo: true | false }
// 사진은 지우지 않고 숨기기만 함 (언제든 되돌릴 수 있게). 신고로 자동 전환된 걸 사진으로 되돌리면 그 뒤로 자동 전환 안 함
// 운영자가 글자형으로 바꾼 것(image_off="admin")은 주인이 사진으로 되돌릴 수 없음
export const PATCH = route(async (req) => {
  const player = await currentPlayer();
  const body = await readJSON(req);
  if (!player || typeof body?.photo !== "boolean") return json({ error: "요청이 올바르지 않아요." }, 400);
  const mine = await select("quizzes", { player_id: player.id }, "id,clues");
  for (const q of mine) {
    if (!q.clues?.image) continue;
    if (body.photo && q.clues.image_off === "admin") continue; // 운영자가 확인하고 글자형으로 바꾼 건 운영자만 되돌림
    const { image_off, ...rest } = q.clues;
    const clues = body.photo ? { ...rest, ...(image_off === "reports" ? { image_kept: true } : {}) } : { ...rest, image_off: "owner" };
    await update("quizzes", { id: q.id }, { clues });
  }
  return json({ player: await playerSummary(player) });
});

// 내 데이터 전부 삭제 (결산, 퀴즈, 내 퀴즈에 달린 응답, 내 응답, 게임 기록)
export const DELETE = route(async () => {
  const player = await currentPlayer();
  if (!player) return json({ ok: true });
  const mine = await select("quizzes", { player_id: player.id }, "id,clues");
  // 운영자가 대시보드에서 고친 기록(admin_quiz)에도 이 퀴즈의 단서·사진 사본이 있어서 같이 지움
  const ids = new Set(mine.map((q) => q.id));
  const fixes = (await select("events", { name: "admin_quiz" }, "id,props")).filter((e) => ids.has(e.props?.quiz_id));
  const urls = new Set(mine.map((q) => q.clues?.image?.url));
  for (const e of fixes) for (const side of ["before", "after"]) urls.add(e.props?.[side]?.clues?.image?.url);
  await Promise.all([...urls].filter(Boolean).map((u) => removeQuizImage(u).catch(() => {})));
  if (fixes.length) await remove("events", { id: { in: fixes.map((e) => e.id) } });
  await remove("players", { id: player.id });
  (await cookies()).delete(COOKIE);
  // 누가 지웠는지는 남기지 않고, 삭제가 있었다는 것만 기록
  await insert("events", { player_id: null, name: "data_delete", props: {} }).catch(() => {});
  return json({ ok: true });
});
