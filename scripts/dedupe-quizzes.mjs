// 이미 올라와 있는 퀴즈에 content_key·answer_key 를 채우고, 같은 결산이 두 번 올라온 것을 찾아 표시
// 기본은 미리보기(아무것도 안 바꿈). 실제로 바꾸려면 --apply
//   npm run dedupe            → 무엇이 바뀔지 보여주기만
//   npm run dedupe -- --apply → 실제로 저장 (운영 DB 라면 운영자 허락 후에)
// 중복으로 표시된 퀴즈는 지워지지 않음. 일반 게임 출제에서만 빠지고 공유 링크로는 계속 풀림
import { answerKey, contentKey } from "../lib/dedupe.js";
import { backend, select, update } from "../lib/store.js";

const apply = process.argv.includes("--apply");
console.log(`저장소: ${backend} / ${apply ? "실제 저장" : "미리보기"}`);

const [quizzes, subs] = await Promise.all([
  select("quizzes", {}, "id,player_id,submission_id,nickname,playable,content_key,answer_key,duplicate_of,created_at"),
  select("submissions", {}, "id,raw"),
]);
const rawOf = new Map(subs.map((s) => [s.id, s.raw]));

let filled = 0;
for (const q of quizzes) {
  const w = rawOf.get(q.submission_id);
  if (!w?.artists?.length) continue;
  const ck = contentKey(w), ak = answerKey(w);
  if (q.content_key !== ck || q.answer_key !== ak) {
    filled += 1;
    q.content_key = ck;
    q.answer_key = ak;
    if (apply) await update("quizzes", { id: q.id }, { content_key: ck, answer_key: ak });
  }
}
console.log(`키를 채운 퀴즈: ${filled}개`);

const groups = new Map();
for (const q of [...quizzes].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
  if (!q.content_key) continue;
  if (!groups.has(q.content_key)) groups.set(q.content_key, []);
  groups.get(q.content_key).push(q);
}
let marked = 0;
for (const list of groups.values()) {
  if (list.length < 2) continue;
  const [first, ...rest] = list;
  for (const q of rest) {
    if (q.player_id === first.player_id || q.duplicate_of) continue;
    marked += 1;
    console.log(`중복: ${q.nickname || "(닉네임 없음)"} ${q.created_at} → 원래 퀴즈 ${first.nickname || "(닉네임 없음)"} ${first.created_at}`);
    if (apply) await update("quizzes", { id: q.id }, { duplicate_of: first.id, playable: false });
  }
}
console.log(`중복으로 표시${apply ? "한" : "할"} 퀴즈: ${marked}개`);
