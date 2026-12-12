// 신고된 문제를 대시보드에서 고치기 (서버 전용)
// DB 구조는 안 바꿈: 퀴즈는 quizzes.clues(jsonb)·playable 만 고치고, 한 일은 events 에 name='admin_quiz' 로 남김
//   props = { quiz_id, action, by(STATS_KEY 이름), before, after, undo_of?, note? }
//   before/after = { clues, playable } 고치기 전·후 값 → "되돌리기"는 before 로 그대로 돌려놓음
//   그 뒤로 퀴즈가 또 바뀌었으면(주인이 바꿈·다른 조치) 되돌리지 않음 (덮어쓰기 방지)
// 게임 쪽 약속 (lib/reports.js · lib/game.js · app/api/me):
//   clues.image_off = "admin"  운영자가 글자형으로 바꿈 (주인은 사진으로 못 돌림)
//   clues.reports_from = 시각  운영자가 사진으로 되돌린 때. 자동 글자형 전환은 이 뒤 신고만 셈
//   clues.admin_unlisted       운영자가 일반 게임에서 뺌 (playable=false)
import sharp from "sharp";
import { find, insert, readQuizImage, saveQuizImage, update } from "./db.js";
import { UserFacingError } from "./http.js";

const REASON = { answer_visible: "정답이 보여요", misread: "글자가 잘못 읽혔어요", other: "기타" };
const ACTION = {
  to_text: "글자형으로 바꿈",
  to_photo: "사진으로 되돌림 (신고 수 0부터)",
  unlist: "일반 게임에서 뺌",
  relist: "일반 게임에 다시 넣음",
  edit_text: "단서 글자 고침",
  remask: "사진 더 가림",
  resolve: "처리 완료",
  undo: "되돌리기",
};
const MASK_FILL = "#18D85F"; // 게임 lib/masks.js 의 MASK_STYLE.row 와 같게
const LISTS = { artists: ["name"], songs: ["title", "artist"], albums: ["title", "artist"] };

// jsonb 는 키 순서를 바꿔 저장해서, 비교할 땐 키를 정렬해서 문자열로
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",")}}` : JSON.stringify(v ?? null));
const snap = (q) => ({ clues: q.clues, playable: q.playable });
const same = (a, b) => stable(a) === stable(b);

async function loadQuiz(id) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new UserFacingError(400, "퀴즈 주소가 올바르지 않아요.");
  const [q] = await find("quizzes", { id }, "id,nickname,platform,playable,clues,created_at,duplicate_of");
  if (!q) throw new UserFacingError(404, "퀴즈를 찾을 수 없어요. 주인이 지웠을 수 있어요.");
  return q;
}

const adminEvents = async (quizId) =>
  (await find("events", { name: "admin_quiz" }, "id,props,created_at")).filter((e) => e.props?.quiz_id === quizId).sort((a, b) => a.created_at.localeCompare(b.created_at));

// 대시보드 상세 칸: 정답, 지금 단서, 신고 목록, 고친 기록
export async function quizDetail(quizId) {
  const q = await loadQuiz(quizId);
  const [options, reports, actions] = await Promise.all([
    find("quiz_options", { quiz_id: quizId }, "name,is_correct,sort"),
    find("events", { name: "quiz_report" }, "player_id,visitor,props,created_at"),
    adminEvents(quizId),
  ]);
  const from = q.clues?.reports_from ? Date.parse(q.clues.reports_from) : 0;
  const lastResolve = Math.max(0, ...actions.filter((a) => a.props.action === "resolve" && !isUndone(a, actions)).map((a) => Date.parse(a.created_at)));
  const mine = reports
    .filter((e) => e.props?.quiz_id === quizId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((e) => ({
      reason: REASON[e.props?.reason] || "기타",
      detail: e.props?.detail || "",
      at: e.created_at,
      counted: !from || Date.parse(e.created_at) >= from, // 자동 전환 셈에 들어가는 신고
      fresh: Date.parse(e.created_at) > lastResolve, // 마지막 "처리 완료" 뒤 신고
    }));
  const now = snap(q);
  return {
    quiz: { id: q.id, nickname: q.nickname, platform: q.platform, playable: q.playable, clues: q.clues, duplicate: !!q.duplicate_of },
    answer: options.find((o) => o.is_correct)?.name || "",
    options: options.sort((a, b) => a.sort - b.sort).map((o) => o.name),
    reports: mine,
    actions: actions
      .map((a) => ({
        id: a.id,
        action: a.props.action,
        label: ACTION[a.props.action] || a.props.action,
        note: a.props.note || "",
        by: a.props.by || "",
        at: a.created_at,
        undone: isUndone(a, actions),
        undoable: a.props.action !== "undo" && !isUndone(a, actions) && (a.props.action === "resolve" || same(a.props.after, now)),
      }))
      .reverse(),
  };
}

const isUndone = (a, all) => all.some((b) => b.props.action === "undo" && b.props.undo_of === a.id);

function cleanText(v) {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  if (!s || s.length > 120) throw new UserFacingError(400, "글자는 1~120자로 적어 주세요.");
  return s;
}

function cleanRects(rects) {
  if (!Array.isArray(rects) || !rects.length || rects.length > 12) throw new UserFacingError(400, "가릴 곳을 1~12개 그려 주세요.");
  return rects.map((r) => {
    const n = (k) => Math.min(1, Math.max(0, Number(r?.[k])));
    const x = n("x"), y = n("y");
    const w = Math.min(n("w"), 1 - x), h = Math.min(n("h"), 1 - y);
    if (!(w > 0.005 && h > 0.005)) throw new UserFacingError(400, "가릴 곳이 너무 작아요. 조금 더 크게 그려 주세요.");
    return { x, y, w, h };
  });
}

async function remaskImage(image, rects) {
  const buf = await readQuizImage(image.url);
  const meta = await sharp(buf).metadata();
  const W = meta.width, H = meta.height;
  const shapes = rects.map((r) => `<rect x="${r.x * W}" y="${r.y * H}" width="${r.w * W}" height="${r.h * H}" fill="${MASK_FILL}"/>`).join("");
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${shapes}</svg>`);
  const out = await sharp(buf).composite([{ input: svg, top: 0, left: 0 }]).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
  // 원래 사진은 지우지 않음 (되돌리기용). 새 파일로 저장해서 주소를 바꿈 → 브라우저 캐시 문제도 없음
  return { ...image, url: await saveQuizImage(out), width: W, height: H };
}

// body: { quizId, action, ... }  → 바뀐 상세 정보
export async function applyAction(body, by) {
  const action = body?.action;
  if (!ACTION[action]) throw new UserFacingError(400, "할 일을 골라 주세요.");
  const q = await loadQuiz(body.quizId);
  const c = q.clues || {};
  const before = snap(q);
  let after = before;
  let undoOf = null;
  const note = typeof body.note === "string" ? body.note.replace(/\s+/g, " ").trim().slice(0, 200) : "";

  if (action === "to_text") {
    if (!c.image) throw new UserFacingError(400, "사진이 없는 문제예요.");
    if (c.image_off) throw new UserFacingError(400, "이미 글자형이에요.");
    after = { ...before, clues: { ...c, image_off: "admin" } };
  } else if (action === "to_photo") {
    if (!c.image || !c.image_off) throw new UserFacingError(400, "이미 사진으로 나오고 있어요.");
    if (c.image_off === "owner") throw new UserFacingError(400, "퀴즈 주인이 직접 글자형으로 바꾼 문제라 사진으로 되돌리지 않아요.");
    const { image_off, ...rest } = c;
    after = { ...before, clues: { ...rest, reports_from: new Date().toISOString() } };
  } else if (action === "unlist") {
    if (!q.playable) throw new UserFacingError(400, "이미 일반 게임에 안 나오는 문제예요.");
    after = { clues: { ...c, admin_unlisted: true }, playable: false };
  } else if (action === "relist") {
    if (!c.admin_unlisted) throw new UserFacingError(400, "운영자가 뺀 문제가 아니에요. (동의 안 함·중복 등은 다시 넣지 않아요)");
    const { admin_unlisted, ...rest } = c;
    after = { clues: rest, playable: true };
  } else if (action === "edit_text") {
    if (!Array.isArray(body.edits) || !body.edits.length || body.edits.length > 30) throw new UserFacingError(400, "고칠 글자가 없어요.");
    const next = { ...c };
    for (const e of body.edits) {
      const fields = LISTS[e?.list];
      if (!fields || !fields.includes(e.field) || !Array.isArray(next[e.list])) throw new UserFacingError(400, "고칠 칸이 올바르지 않아요.");
      next[e.list] = next[e.list].map((x) => {
        if (x.rank !== e.rank) return x;
        if (x.masked || (e.field === "artist" && x.artist_masked) || x[e.field] == null) throw new UserFacingError(400, "가려진 칸은 고칠 수 없어요.");
        return { ...x, [e.field]: cleanText(e.value) };
      });
    }
    after = { ...before, clues: next };
  } else if (action === "remask") {
    if (!c.image?.url) throw new UserFacingError(400, "사진이 없는 문제예요.");
    after = { ...before, clues: { ...c, image: await remaskImage(c.image, cleanRects(body.rects)) } };
  } else if (action === "undo") {
    const target = (await adminEvents(q.id)).find((a) => a.id === body.eventId);
    if (!target || target.props.action === "undo") throw new UserFacingError(400, "되돌릴 기록을 찾을 수 없어요.");
    if ((await adminEvents(q.id)).some((b) => b.props.undo_of === target.id)) throw new UserFacingError(400, "이미 되돌렸어요.");
    if (target.props.action !== "resolve") {
      if (!same(target.props.after, before)) throw new UserFacingError(409, "그 뒤로 이 문제가 또 바뀌어서 되돌릴 수 없어요. 더 나중에 한 것부터 되돌려 주세요.");
      after = target.props.before;
    }
    undoOf = target.id;
  }

  if (action !== "resolve" && action !== "undo" && same(after, before)) throw new UserFacingError(400, "바뀐 게 없어요.");
  if (!same(after, before)) await update("quizzes", { id: q.id }, { clues: after.clues, playable: after.playable });
  await insert("events", {
    player_id: null,
    name: "admin_quiz",
    path: "/admin",
    props: { quiz_id: q.id, action, by, before, after, ...(undoOf ? { undo_of: undoOf } : {}), ...(note ? { note } : {}) },
  });
  return quizDetail(q.id);
}
