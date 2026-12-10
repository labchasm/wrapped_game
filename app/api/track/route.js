// 성과 정리용 행동 기록. 브라우저가 보내는 이름은 아래 목록만 받음
// (quiz_created, data_delete 는 서버에서 직접 기록. 문제 풀이는 answers 테이블에 이미 있음)
import { json, readJSON, route, currentPlayer } from "@/lib/http";
import { deviceInfo } from "@/lib/device";
import { insert } from "@/lib/store";

const NAMES = new Set([
  "visit", // 페이지 열람 (유입 경로 포함)
  "upload_pick", // 결산 사진 고름
  "extract_ok", // 사진 인식 성공
  "extract_fail", // 사진 인식 실패
  "manual_input", // 사진 없이 직접 입력
  "story_make", // 스토리용 이미지 만들기 (공유창/다운로드)
  "link_copy", // 퀴즈 링크 복사
  "share_click", // 내 퀴즈 화면(/me) "내 퀴즈 공유하기" 아이콘 (props.to: link/kakao/x/threads, props.result: copied/kakao(카톡 바로 열림)/shared(공유창)/opened/cancelled/failed)
  "owner_link_copy", // 이어보기(내 기록) 링크 복사
  "taste_start", // 공유 퀴즈를 푼 뒤 업로드 없이 맛보기 시작
  "share_answer", // 친구 퀴즈 링크(/q)에서 답함 (방문자와 이어 보려고. 답 자체는 answers 에 있음)
  "cta_upload", // "내 결산 올리고 시작하기" 누름 (props.from: shared=친구 퀴즈 화면, taste=맛보기 끝)
  "follow_click", // "인스타그램 팔로우하기" 누름 (props.from: home, result, shared, taste)
]);

const clean = (v, n = 120) => (typeof v === "string" ? v.slice(0, n) : typeof v === "number" || typeof v === "boolean" ? v : undefined);

export const POST = route(async (req) => {
  const body = await readJSON(req);
  if (!body || !NAMES.has(body.name)) return json({ ok: false }, 400);
  const props = {};
  for (const [k, v] of Object.entries(body.props || {}).slice(0, 12)) {
    const c = clean(v);
    if (c !== undefined && /^[a-z_]{1,24}$/.test(k)) props[k] = c;
  }
  const [player, device] = await Promise.all([currentPlayer(), deviceInfo()]);
  props.device = device.label;
  if (device.country) props.country = device.country;
  await insert("events", {
    player_id: player?.id || null,
    visitor: clean(body.visitor, 40) || null,
    name: body.name,
    path: clean(body.path, 200) || null,
    props,
    device_key: device.key,
  });
  return json({ ok: true });
});
