// 대시보드 숫자 API. 환경변수 STATS_KEY 에 등록된 비밀번호를 아는 사람만 볼 수 있음
// 사람마다 따로 주려면 쉼표로 여러 개: STATS_KEY=윤지:비번1,민수:비번2 (이름은 메모용, 빼도 됨)
// 한 사람을 빼려면 그 항목만 지우고 다시 배포 (vercel deploy --prod). STATS_KEY 가 없으면 이 기능은 꺼져 있음 (404)
import { createHash, timingSafeEqual } from "node:crypto";
import { json, route } from "../../../lib/http.js";
import { computeStats } from "../../../lib/stats.js";

const digest = (s) => createHash("sha256").update(String(s)).digest();
const passwords = () =>
  (process.env.STATS_KEY || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.includes(":") ? s.slice(s.indexOf(":") + 1) : s).trim())
    .filter((s) => s.length >= 6);

export const GET = route(async (req) => {
  const list = passwords();
  if (!list.length) return json({ error: "대시보드가 꺼져 있어요. Vercel 환경변수 STATS_KEY 를 넣어 주세요." }, 404);
  let raw = req.headers.get("x-stats-key") || "";
  try {
    raw = decodeURIComponent(raw); // 한글 비밀번호도 되게 브라우저에서 인코딩해서 보냄
  } catch {}
  const given = digest(raw);
  // 하나라도 맞으면 통과 (비교는 전부 다 해서 시간 차이로 알아내지 못하게)
  const ok = list.map((p) => timingSafeEqual(given, digest(p))).some(Boolean);
  if (!ok) return json({ error: "비밀번호가 맞지 않아요." }, 401);
  const days = Math.min(Math.max(Number(new URL(req.url).searchParams.get("days")) || 14, 7), 60);
  const params = new URL(req.url).searchParams;
  return json(await computeStats({ days, range: params.get("range") || "all", from: params.get("from"), to: params.get("to") }));
});
