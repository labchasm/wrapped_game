import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

test("격리된 가상 데이터: 결산 생성 → 첫 게임 → 결과 → 추가 게임 → 공유·복원·신고·삭제", async () => {
  for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "OPENAI_API_KEY"]) {
    assert.ok(!process.env[key], "운영 연결 금지: " + key);
  }
  const cwd = process.cwd();
  const dir = await mkdtemp(join(tmpdir(), "wrapped-flow-"));
  const oldFetch = globalThis.fetch;
  process.chdir(dir);
  // 외부 API 호출 없이 실제 조회·생성 로직을 실행하는 가상 iTunes 응답.
  globalThis.fetch = async (input) => {
    const u = new URL(typeof input === "string" ? input : input.url ?? String(input));
    assert.equal(u.hostname, "itunes.apple.com");
    const term = u.searchParams.get("term");
    const id = [...term].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 1);
    return Response.json({ results: [{ artistId: id, artistName: term }] });
  };
  try {
    const store = await import("../lib/store.js");
    const game = await import("../lib/game.js");
    const quiz = await import("../lib/quiz.js");
    const images = await import("../lib/images.js");
    const mask = await import("../lib/maskImage.js");
    const reports = await import("../lib/reports.js");
    assert.equal(store.backend, "local");
    const preset = ["Fixture Wrong A", "Fixture Wrong B", "Fixture Wrong C"];
    const wrapped = (i, platform = "Spotify") => quiz.sanitizeWrapped({
      platform, artists: [1, 2, 3].map(n => ({ name: "Fixture " + i + " Artist " + n, temperature: 98 - n })),
      songs: [{ title: "Fixture Song " + i, artist: "Fixture " + i + " Artist 1" }], minutes: 1234,
    });
    const create = async (i, platform = "Spotify", extra = {}) => {
      const player = await game.createPlayer({ nickname: "fixture" + i });
      const w = wrapped(i, platform);
      assert.equal(quiz.validateWrapped(w), null);
      const q = await quiz.createSubmissionAndQuiz({ player, wrapped: w, nickname: player.nickname,
        consentGame: true, consentContent: false, presetDistractors: preset, ...extra });
      const opts = await store.select("quiz_options", { quiz_id: q.id });
      assert.equal(opts.length, 4);
      assert.equal(opts.filter(o => o.is_correct).length, 1);
      assert.equal(q.playable, true);
      assert.ok(quiz.publicQuiz(q, opts).options.every(o => !("is_correct" in o)));
      return { player, q, w, opts };
    };
    const seeds = [];
    for (let i = 0; i < 7; i++) seeds.push(await create(i, ["Spotify", "Apple Music", "Melon", "YouTube Music"][i % 4]));
    const me = await create(100);
    const guest = await game.createPlayer();
    const taste = await game.tasteQuestion(guest);
    assert.equal(taste.mode, "taste");
    const choice = taste.quiz.options[0];
    const share = await game.submitAnswer(guest, { quizId: taste.quiz.id, optionId: choice.id, route: "share" });
    assert.equal(share.distribution.total, 1);
    assert.equal((await game.playerSummary(guest)).ranking, null);
    assert.equal((await game.playerSummary(me.player)).firstGame, null);
    const visited = new Set();
    for (let i = 0; i < 5; i++) {
      const next = await game.nextQuestion(me.player);
      assert.equal(next.mode, "first");
      assert.equal(next.index, i + 1);
      assert.equal(next.total, 5);
      assert.notEqual(next.quiz.id, me.q.id);
      assert.ok(!visited.has(next.quiz.id));
      visited.add(next.quiz.id);
      const opts = await store.select("quiz_options", { quiz_id: next.quiz.id });
      const opt = opts.find(o => o.is_correct === (i < 4));
      const answer = await game.submitAnswer(me.player, { quizId: next.quiz.id, optionId: opt.id, route: "game" });
      assert.equal(answer.correct, i < 4);
      assert.equal(answer.firstGameFinished, i === 4);
    }
    const summary = await game.playerSummary(me.player);
    assert.equal(summary.firstGame.correct, 4);
    assert.equal(summary.firstGame.total, 5);
    assert.equal(summary.firstGame.topPercent, 100);
    assert.equal(summary.ranking.topPercent, 100);
    assert.equal(summary.ranking.count, 1);
    assert.equal(summary.ranking.score, 3.2);
    assert.equal(summary.ranking.rank, 1);
    assert.equal(summary.myQuiz.id, me.q.id);
    const next = await game.nextQuestion(me.player);
    assert.equal(next.mode, "extra");
    const extra = (await store.select("quiz_options", { quiz_id: next.quiz.id })).find(o => o.is_correct);
    await game.submitAnswer(me.player, { quizId: next.quiz.id, optionId: extra.id, route: "game" });
    const dup = await game.submitAnswer(me.player, { quizId: next.quiz.id, optionId: extra.id, route: "game" });
    assert.equal(dup.duplicate, true);
    // 랭킹 캐시를 새로 읽지 않아도 더 푼 문제가 바로 반영돼야 함 (결과 화면 점수·상위 %)
    const after = (await game.playerSummary(me.player)).ranking;
    assert.equal(after.answered, 6);
    assert.equal(after.correct, 5);
    const own = await game.submitAnswer(me.player, { quizId: me.q.id, optionId: me.opts[0].id, route: "game" });
    assert.equal(own.status, 400);
    const two = await create(101);
    for (let i = 0; i < 5; i++) {
      const n = await game.nextQuestion(two.player);
      const wrong = (await store.select("quiz_options", { quiz_id: n.quiz.id })).find(o => !o.is_correct);
      await game.submitAnswer(two.player, { quizId: n.quiz.id, optionId: wrong.id, route: "game" });
    }
    assert.equal((await game.playerSummary(two.player)).ranking.count, 2);
    assert.equal((await game.playerSummary(two.player)).firstGame.topPercent, 100);
    assert.equal((await game.playerSummary(me.player)).ranking.topPercent, 50);
    assert.equal((await game.playerSummary(me.player)).firstGame.topPercent, 100);
    assert.equal((await game.findPlayer(me.player.secret)).id, me.player.id);
    // 가상 이미지만 사용: 서명 확인, 마스킹, 저장, 공개 데이터, 신고 전환.
    const buf = await sharp({ create: { width: 720, height: 1280, channels: 3, background: "#ffffff" } }).png().toBuffer();
    const plan = { crop: { x: 0, y: 0, w: 1, h: 1 }, rects: [{ x: .2, y: .2, w: .2, h: .05, kind: "row" }, { x: .1, y: .1, w: .1, h: .08, kind: "art" }] };
    const sig = images.signImage(buf, plan, "Fixture");
    assert.equal(images.verifyImage(buf, plan, "Fixture", sig), true);
    assert.equal(images.verifyImage(buf, plan, "Other", sig), false);
    const masked = await mask.renderMasked(buf, plan);
    assert.equal(masked.width, 720);
    const imageUrl = await images.saveQuizImage(masked.buffer);
    const photo = await create(102, "Spotify", { image: { url: imageUrl, width: masked.width, height: masked.height } });
    assert.ok(quiz.publicQuiz(photo.q, photo.opts).clues.image);
    for (let i = 0; i < 3; i++) await reports.reportQuiz({ quizId: photo.q.id, reason: "answer_visible", route: "share", player: null, visitor: "fixture" + i, device: { key: null, label: "test" } });
    const reported = await store.selectOne("quizzes", { id: photo.q.id });
    assert.equal(reported.clues.image_off, "reports");
    assert.equal(quiz.publicQuiz(reported, photo.opts).clues.image, undefined);
    await images.removeQuizImage(imageUrl);
    await store.remove("players", { id: me.player.id });
    assert.equal(await game.findPlayer(me.player.secret), null);
    assert.equal((await store.select("quizzes", { player_id: me.player.id })).length, 0);
    console.log("FLOW PASS: Spotify/Apple/Melon/YouTube, consent/quiz, taste/share, 5 answers, first ranking 100%, second player, extra/duplicate, restore, mask/sign/storage, report, deletion");
  } finally {
    globalThis.fetch = oldFetch;
    process.chdir(cwd);
    await rm(dir, { recursive: true, force: true });
  }
});
