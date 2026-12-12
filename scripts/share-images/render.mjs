// 링크 미리보기 이미지·탭 아이콘을 template.html 에서 PNG로 만듦 (한 번 만들어 커밋하는 용도)
// 실행: node scripts/share-images/render.mjs  (Playwright 필요: npx playwright install chromium)
import { chromium } from "playwright";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.join(here, "../../app");
const out = process.argv[2]; // 미리보기만 볼 때 폴더 지정

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
await page.goto("file://" + path.join(here, "template.html"));
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);

const shot = (id) => page.locator(`#${id}`).screenshot();
const home = await shot("home");
const quiz = await shot("quiz");
const icon = await shot("icon");
await browser.close();

const save = (buf, file) => sharp(buf).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile(file);
if (out) {
  await save(home, path.join(out, "og-home.png"));
  await save(quiz, path.join(out, "og-quiz.png"));
  await save(icon, path.join(out, "icon.png"));
} else {
  await save(home, path.join(app, "opengraph-image.png"));
  await save(quiz, path.join(app, "q/[id]/opengraph-image.png"));
  await save(quiz, path.join(here, "../../public/brand/shared-quiz.png"));
  await sharp(icon).resize(180, 180).png().toFile(path.join(app, "apple-icon.png"));
  await sharp(icon).resize(192, 192).png().toFile(path.join(app, "icon.png"));
  await sharp(icon).resize(48, 48).png().toFile(path.join(here, "favicon-48.png")); // favicon.ico 원본 → python PIL 로 16·32·48 ico 변환 후 지움
}
console.log("done");
