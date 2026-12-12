// 한영 문구 비교표(마크다운) 만들기: node scripts/i18n-doc.mjs [폴더]
// lib/i18n.js 의 문구를 화면별 표로 뽑음. 폴더를 주면 화면별 파일로 저장
import { MESSAGES, SECTIONS } from "../lib/i18n.js";
import fs from "node:fs";
import path from "node:path";

const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " / ").replace(/\*/g, "\\*");
const out = process.argv[2];
let all = "";
for (const [id, title] of SECTIONS) {
  const rows = Object.entries(MESSAGES).filter(([, m]) => m.section === id);
  const md = `## ${title}\n\n| 위치 | 한국어 | English |\n| --- | --- | --- |\n` +
    rows.map(([, m]) => `| ${cell(m.where)} | ${cell(m.ko)} | ${cell(m.en)} |`).join("\n") + "\n";
  if (out) fs.writeFileSync(path.join(out, `${id}.md`), md);
  all += md + "\n";
}
if (!out) process.stdout.write(all);
