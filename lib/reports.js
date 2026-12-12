// "문제가 이상해요" 신고 (서버 전용)
// 새 테이블 없이 events 에 name='quiz_report' 로 저장. props = { quiz_id, reason, route }
// 같은 사람(플레이어 → 없으면 방문자 id → 없으면 접속 환경)이 같은 문제를 여러 번 신고해도 1건으로 셈
// 사진 문제에 서로 다른 사람 AUTO_TEXT_AT 명이 신고하면 자동으로 글자형으로 바꿈 (clues.image_off = "reports")
// 퀴즈 주인이 다시 사진으로 되돌리면(clues.image_kept) 그 뒤로는 자동으로 바꾸지 않음
import { insert, select, selectOne, update } from "./store.js";
import { UserFacingError } from "./ai.js";

export const REPORT_REASONS = {
  answer_visible: "정답이 보여요",
  misread: "글자가 잘못 읽혔어요",
  other: "기타",
};
export const AUTO_TEXT_AT = 3;

const reporterOf = (e) => (e.player_id ? `p:${e.player_id}` : e.visitor ? `v:${e.visitor}` : e.device_key ? `d:${e.device_key}` : null);

async function reportsFor(quizId) {
  const rows = await select("events", { name: "quiz_report" }, "player_id,visitor,device_key,props,created_at");
  return rows.filter((e) => e.props?.quiz_id === quizId);
}

export function countReporters(rows) {
  return new Set(rows.map(reporterOf).filter(Boolean)).size;
}

export async function reportQuiz({ quizId, reason, route, player, visitor, device }) {
  if (!REPORT_REASONS[reason]) throw new UserFacingError(400, "신고 이유를 골라 주세요.");
  const quiz = await selectOne("quizzes", { id: quizId }, "id,player_id,clues");
  if (!quiz) throw new UserFacingError(400, "퀴즈를 찾을 수 없어요.");
  if (player && quiz.player_id === player.id) throw new UserFacingError(400, "내 퀴즈는 내 퀴즈 화면에서 글자형으로 바꿀 수 있어요.");

  const row = { player_id: player?.id || null, visitor: visitor || null, device_key: device.key || null };
  const me = reporterOf(row);
  const before = await reportsFor(quizId);
  if (!me || !before.some((e) => reporterOf(e) === me)) {
    await insert("events", {
      ...row,
      name: "quiz_report",
      path: route === "share" ? `/q/${quizId}` : route === "taste" ? "/taste" : "/play",
      props: { quiz_id: quizId, reason, route, photo: !!quiz.clues?.image && !quiz.clues?.image_off, event_version: 3, device: device.label },
    });
    before.push(row);
  }

  const c = quiz.clues || {};
  if (c.image && !c.image_off && !c.image_kept && countReporters(before) >= AUTO_TEXT_AT) {
    await update("quizzes", { id: quizId }, { clues: { ...c, image_off: "reports" } });
  }
  return { ok: true };
}
