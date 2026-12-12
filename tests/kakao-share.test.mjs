import test from "node:test";
import assert from "node:assert/strict";
import { SHARE_TITLE, quizShareUrl, tagShareUrl } from "../lib/share.js";
import { shareKakao } from "../app/_components/kakao.js";

test("카카오톡 공유창과 복사 대체 경로는 빈 줄 없이 동일한 두 줄을 전달", async () => {
  const url = tagShareUrl(quizShareUrl("example-id"), "kakao");
  const title = SHARE_TITLE;
  const expected = title + "\n" + url;
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const setNavigator = (value) => Object.defineProperty(globalThis, "navigator", { configurable: true, value });
  try {
    let payload;
    setNavigator({ share: async (value) => { payload = value; } });
    assert.equal(await shareKakao({ url, title }), "shared");
    assert.deepEqual(payload, { text: expected });
    assert.equal(payload.text.split("\n").length, 2);
    let copied;
    setNavigator({ clipboard: { writeText: async (value) => { copied = value; } } });
    assert.equal(await shareKakao({ url, title }), "copied");
    assert.equal(copied, expected);
    setNavigator({ share: async () => { const e = new Error(); e.name = "AbortError"; throw e; }, clipboard: { writeText: async () => assert.fail("cancelled share copied") } });
    assert.equal(await shareKakao({ url, title }), "cancelled");
  } finally {
    if (original) Object.defineProperty(globalThis, "navigator", original);
    else delete globalThis.navigator;
  }
});
