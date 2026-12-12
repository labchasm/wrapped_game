// 대시보드 비밀번호 확인. 환경변수 STATS_KEY 에 등록된 비밀번호를 아는 사람만 볼 수 있음
// 사람마다 따로 주려면 쉼표로 여러 개: STATS_KEY=윤지:비번1,민수:비번2 (이름은 고친 기록에 남음)
// 신고된 문제를 고칠 수 있는 사람을 줄이려면 STATS_EDITORS=윤지,은성 (없으면 비밀번호 있는 사람 모두)
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s) => createHash("sha256").update(String(s)).digest();
const accounts = () =>
  (process.env.STATS_KEY || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.includes(":") ? { name: s.slice(0, s.indexOf(":")).trim(), pass: s.slice(s.indexOf(":") + 1).trim() } : { name: "", pass: s }))
    .filter((a) => a.pass.length >= 6);

// { ok, name, canEdit } 또는 { error, status }
export function checkKey(req) {
  const list = accounts();
  if (!list.length) return { error: "대시보드가 꺼져 있어요. Vercel 환경변수 STATS_KEY 를 넣어 주세요.", status: 404 };
  let raw = req.headers.get("x-stats-key") || "";
  try {
    raw = decodeURIComponent(raw); // 한글 비밀번호도 되게 브라우저에서 인코딩해서 보냄
  } catch {}
  const given = digest(raw);
  // 전부 다 비교해서 시간 차이로 알아내지 못하게
  const hits = list.map((a) => timingSafeEqual(given, digest(a.pass)));
  const i = hits.indexOf(true);
  if (i < 0) return { error: "비밀번호가 맞지 않아요.", status: 401 };
  const name = list[i].name || "이름 없음";
  const editors = (process.env.STATS_EDITORS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return { ok: true, name, canEdit: !editors.length || editors.includes(list[i].name) };
}
