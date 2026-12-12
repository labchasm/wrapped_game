import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("공유 이미지의 고정 공개 URL 및 OG 원본 일치", () => {
  const read = (path) => readFileSync(new URL("../" + path, import.meta.url));
  assert.match(read("app/me/page.js").toString(), /imageUrl=\{\`\$\{PUBLIC_SITE_URL\}\/brand\/shared-quiz\.png\`\}/);
  assert.deepEqual(read("public/brand/shared-quiz.png"), read("app/q/[id]/opengraph-image.png"));
  assert.match(read("scripts/share-images/render.mjs").toString(), /public\/brand\/shared-quiz\.png/);
});
