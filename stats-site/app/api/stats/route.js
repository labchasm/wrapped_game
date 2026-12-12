// 대시보드 숫자 API. 비밀번호 확인은 lib/auth.js
// 한 사람을 빼려면 STATS_KEY 에서 그 항목만 지우고 다시 배포 (vercel deploy --prod). STATS_KEY 가 없으면 이 기능은 꺼져 있음 (404)
import { json, route } from "../../../lib/http.js";
import { checkKey } from "../../../lib/auth.js";
import { computeStats } from "../../../lib/stats.js";

export const GET = route(async (req) => {
  const who = checkKey(req);
  if (!who.ok) return json({ error: who.error }, who.status);
  const days = Math.min(Math.max(Number(new URL(req.url).searchParams.get("days")) || 14, 7), 60);
  const params = new URL(req.url).searchParams;
  const stats = await computeStats({ days, range: params.get("range") || "all", from: params.get("from"), to: params.get("to") });
  return json({ ...stats, me: { name: who.name, canEdit: who.canEdit } });
});
