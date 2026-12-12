import test from "node:test";
import assert from "node:assert/strict";
import { SHARE_TITLE, quizShareUrl, tagShareUrl } from "../lib/share.js";
import { shareKakao } from "../app/_components/kakao.js";

test("카카오톡 공유 문구와 URL은 별도 필드로 전달하고 문구의 앞뒤 줄바꿈을 제거", async () => {
  const url = tagShareUrl(quizShareUrl("example-id"), "kakao");
  const title = " \n" + SHARE_TITLE + "\n\n ";
  const expected = SHARE_TITLE + "\n" + url;
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const setNavigator = (value) => Object.defineProperty(globalThis, "navigator", { configurable: true, value });
  try {
    let payload;
    setNavigator({ share: async (value) => { payload = value; } });
    assert.equal(await shareKakao({ url, title }), "shared");
    assert.deepEqual(payload, { text: SHARE_TITLE, url });
    assert.equal(payload.text.includes("\n"), false);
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
