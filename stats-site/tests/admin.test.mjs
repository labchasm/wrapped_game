import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("신고된 문제 고치기: 전환·빼기·글자 고치기·되돌리기 (가상 로컬 DB)", async () => {
  for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) assert.ok(!process.env[key], "운영 연결 금지: " + key);
  const dir = await mkdtemp(join(tmpdir(), "stats-admin-"));
  const file = join(dir, "db.json");
  process.env.LOCAL_DB = file;
  const id = "11111111-1111-4111-8111-111111111111";
  const clues = { platform: "Spotify", artists: [{ rank: 2, name: "B" }], songs: [{ rank: 1, title: "S1", artist: null, artist_masked: true }, { rank: 2, title: "Secnd", artist: "B" }], image: { url: "/api/img/x.jpg", width: 10, height: 10 }, image_off: "reports" };
  await writeFile(file, JSON.stringify({ quizzes: [{ id, nickname: "n", platform: "Spotify", playable: true, clues }], quiz_options: [{ quiz_id: id, name: "A", is_correct: true, sort: 0 }], events: [{ id: "e1", name: "quiz_report", props: { quiz_id: id, reason: "other", detail: "이상해요" }, created_at: "2026-12-01T00:00:00Z" }] }));
  const { applyAction, quizDetail } = await import("../lib/admin.js");
  const quiz = async () => JSON.parse(await readFile(file, "utf8")).quizzes[0];

  let d = await quizDetail(id);
  assert.equal(d.answer, "A");
  assert.equal(d.reports[0].detail, "이상해요");

  d = await applyAction({ quizId: id, action: "to_photo" }, "윤지");
  assert.equal((await quiz()).clues.image_off, undefined);
  assert.ok((await quiz()).clues.reports_from);
  assert.equal(d.reports[0].counted, false); // 되돌리기 전 신고는 자동 전환 셈에서 빠짐

  await applyAction({ quizId: id, action: "edit_text", edits: [{ list: "songs", rank: 2, field: "title", value: "Second" }] }, "윤지");
  assert.equal((await quiz()).clues.songs[1].title, "Second");
  await assert.rejects(applyAction({ quizId: id, action: "edit_text", edits: [{ list: "songs", rank: 1, field: "artist", value: "A" }] }, "윤지"), /가려진/);

  await applyAction({ quizId: id, action: "unlist" }, "윤지");
  assert.equal((await quiz()).playable, false);

  d = await quizDetail(id);
  const [unlist, edit, photo] = d.actions;
  assert.deepEqual([unlist.action, edit.action, photo.action], ["unlist", "edit_text", "to_photo"]);
  assert.equal(edit.undoable, false); // 나중에 한 것(빼기)부터
  await assert.rejects(applyAction({ quizId: id, action: "undo", eventId: edit.id }, "윤지"), /또 바뀌어서/);

  await applyAction({ quizId: id, action: "undo", eventId: unlist.id }, "윤지");
  await applyAction({ quizId: id, action: "undo", eventId: edit.id }, "윤지");
  await applyAction({ quizId: id, action: "undo", eventId: photo.id }, "윤지");
  const back = await quiz();
  assert.equal(back.playable, true);
  assert.deepEqual(back.clues, clues); // 처음 상태 그대로
  await assert.rejects(applyAction({ quizId: id, action: "undo", eventId: photo.id }, "윤지"), /이미 되돌렸어요/);
});
