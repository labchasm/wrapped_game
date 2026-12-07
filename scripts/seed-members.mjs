// 멤버 결산을 초기 문제로 등록:  npm run seed
// 같은 label 의 멤버가 이미 있으면 건너뜀. (label 은 players.nickname 에 관리용으로 저장, 화면에는 quizzes.nickname 만 보임) --reset 이면 멤버 데이터를 지우고 다시 넣음.
import { readFile } from "node:fs/promises";
import { insert, remove, select, backend } from "../lib/store.js";
import { createSubmissionAndQuiz, sanitizeWrapped, validateWrapped } from "../lib/quiz.js";
import { removeQuizImage } from "../lib/images.js";

// data/members.json 은 퀴즈 정답이 들어 있어 git 에 올리지 않음 (형식은 data/members.example.json 참고)
const file = new URL("../data/members.json", import.meta.url);
const raw = await readFile(file, "utf8").catch(() => {
  console.error("data/members.json 이 없어요. data/members.example.json 을 복사해서 만들어 주세요.");
  process.exit(1);
});
const { members } = JSON.parse(raw);
const reset = process.argv.includes("--reset");
console.log(`저장소: ${backend}`);

if (reset) {
  const old = await select("players", { is_member: true });
  // 사진 문제 이미지도 같이 지움
  const oldQuizzes = old.length ? await select("quizzes", { player_id: { in: old.map((p) => p.id) } }, "clues") : [];
  for (const q of oldQuizzes) if (q.clues?.image?.url) await removeQuizImage(q.clues.image.url).catch(() => {});
  if (old.length) await remove("players", { id: { in: old.map((p) => p.id) } });
  console.log(`기존 멤버 ${old.length}명 삭제`);
}

for (const m of members) {
  const existing = await select("players", { is_member: true, nickname: m.label });
  if (existing.length) {
    console.log(`- ${m.label}: 이미 있음, 건너뜀`);
    continue;
  }
  const wrapped = sanitizeWrapped(m.wrapped);
  const problem = validateWrapped(wrapped);
  if (problem) {
    console.log(`- ${m.label}: ${problem}`);
    continue;
  }
  const [player] = await insert("players", { id: crypto.randomUUID(), secret: crypto.randomUUID().replace(/-/g, ""), nickname: m.label, is_member: true });
  try {
    const quiz = await createSubmissionAndQuiz({
      player, wrapped, nickname: m.nickname || null, consentGame: true, consentContent: true, isMember: true, presetDistractors: m.distractors,
    });
    const opts = await select("quiz_options", { quiz_id: quiz.id });
    console.log(`- ${m.label}: 정답 ${wrapped.artists[0].name} / 보기 ${opts.map((o) => o.name).join(", ")}`);
  } catch (e) {
    await remove("players", { id: player.id });
    console.log(`- ${m.label}: 실패 (${e.message}) — 원인을 확인하고 다시 실행하세요`);
  }
}
