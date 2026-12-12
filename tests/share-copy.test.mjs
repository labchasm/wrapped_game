import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PUBLIC_SITE_URL, SHARE_TITLE, quizShareUrl, tagShareUrl, shareIntentUrl, shareText, shareTitle } from "../lib/share.js";

test("공개 도메인과 카카오·X·Threads 공유 문구, 유입 태그", () => {
  assert.equal(PUBLIC_SITE_URL, "https://www.wrapped-game.com");
  assert.equal(SHARE_TITLE, "내 연말결산 1위 아티스트 맞혀봐!");
  const quiz = quizShareUrl("example-id");
  assert.equal(quiz, "https://www.wrapped-game.com/q/example-id");
  // 영어로 공유하면 받는 사람도 영어로 보게 ?lang=en
  assert.equal(quizShareUrl("example-id", "en"), "https://www.wrapped-game.com/q/example-id?lang=en");
  assert.equal(shareTitle("ko"), SHARE_TITLE);
  assert.equal(new URL(tagShareUrl(quizShareUrl("example-id", "en"), "kakao")).searchParams.get("lang"), "en");
  for (const channel of ["x", "threads"]) {
    const intent = new URL(shareIntentUrl(channel, quiz));
    assert.equal(intent.hostname, channel === "x" ? "x.com" : "www.threads.com");
    assert.equal(intent.searchParams.get("text"), SHARE_TITLE);
    const url = new URL(intent.searchParams.get("url"));
    assert.equal(url.origin, PUBLIC_SITE_URL);
    assert.equal(url.pathname, "/q/example-id");
    assert.equal(url.searchParams.get("utm_source"), channel);
    assert.equal(url.searchParams.get("utm_medium"), "share");
  }
  for (const channel of ["kakao", "copy", "story"]) {
    const url = new URL(tagShareUrl(quiz, channel));
    assert.equal(url.origin, PUBLIC_SITE_URL);
    assert.equal(url.searchParams.get("utm_source"), channel);
  }
  assert.equal(shareText(tagShareUrl(quiz, "kakao")), SHARE_TITLE + "\n" + quiz + "?utm_source=kakao&utm_medium=share");
  const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  assert.match(read("app/me/page.js"), /title=\{shareTitle\(lang\)\}/);
  assert.match(read("app/me/page.js"), /const quizUrl = quizShareUrl\(q.id, lang\)/);
  assert.match(read("app/me/page.js"), /const ownerUrl = \`\$\{origin\}\/r\//);
  assert.match(read("app/q/[id]/page.js"), /const title = shareTitle\(lang\)/);
  assert.match(read("app/layout.js"), /metadataBase: new URL\(PUBLIC_SITE_URL\)/);
  assert.match(read("app/_components/kakao.js"), /writeText\(shareText\(url, title\)\)/);
});
