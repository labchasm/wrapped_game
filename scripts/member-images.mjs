// 멤버 퀴즈를 사진 문제로 바꾸기:  npm run member-images
// data/members.json 의 source(원본 캡처 파일 이름)를 찾아 1위를 가린 사진을 만들고 퀴즈에 붙임.
// 원본 캡처는 저장소 밖 폴더에 있음 (기본: 저장소의 상위 폴더. 바꾸려면 --dir 폴더경로)
// 이미 사진이 있는 퀴즈는 건너뜀. --force 면 다시 만듦 (이전 사진은 삭제)
// 원본 자체는 저장하지 않고, 가린 버전만 저장함.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { backend, select, selectOne, update } from "../lib/store.js";
import { planFor, renderMasked } from "../lib/maskImage.js";
import { removeQuizImage, saveQuizImage } from "../lib/images.js";

const arg = (k) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
const dir = arg("--dir") || path.resolve(fileURLToPath(new URL("..", import.meta.url)), "..");
const force = process.argv.includes("--force");
const raw = await readFile(new URL("../data/members.json", import.meta.url), "utf8").catch(() => {
  console.error("data/members.json 이 없어요.");
  process.exit(1);
});
const { members } = JSON.parse(raw);
console.log(`저장소: ${backend} / 원본 폴더: ${dir}`);

for (const m of members) {
  const file = String(m.source || "").split(" (")[0].trim();
  const player = await selectOne("players", { is_member: true, nickname: m.label });
  const quiz = player && (await select("quizzes", { player_id: player.id }))[0];
  if (!quiz) {
    console.log(`- ${m.label}: 퀴즈 없음 (먼저 npm run seed)`);
    continue;
  }
  if (quiz.clues?.image && !force) {
    console.log(`- ${m.label}: 이미 사진 있음, 건너뜀`);
    continue;
  }
  const buf = await readFile(path.join(dir, file)).catch(() => null);
  if (!buf) {
    console.log(`- ${m.label}: 원본 파일 없음 (${file})`);
    continue;
  }
  // 여기선 AI를 부르지 않아서 플랫폼별 고정 위치로만 가림 (곡 줄은 예전처럼 줄 전체)
  const plan = await planFor(buf, { ...quiz.clues, platform: quiz.platform });
  const out = plan && (await renderMasked(buf, plan));
  if (!out) {
    console.log(`- ${m.label}: 이 캡처는 사진 문제 모양이 아니에요 → 글자 문제 유지`);
    continue;
  }
  const url = await saveQuizImage(out.buffer);
  const { image: old, ...rest } = quiz.clues;
  await update("quizzes", { id: quiz.id }, { clues: { ...rest, image: { url, width: out.width, height: out.height } } });
  if (old?.url) await removeQuizImage(old.url).catch(() => {});
  console.log(`- ${m.label}: 사진 문제로 바꿈 (${quiz.platform})`);
}
