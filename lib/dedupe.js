// 같은 결산이 두 번 올라온 경우 알아보기 (서버 전용)
// - content_key: 플랫폼 + 아티스트 순위 + 곡·앨범 제목이 같으면 같은 값 (재생 시간·닉네임은 안 봄)
// - answer_key: 플랫폼 + 1위 아티스트
// - device_key(lib/device.js)가 같고 닉네임이나 1위가 같으면 같은 사람이 다른 브라우저에서 다시 올린 것으로 봄
// 중복으로 판단된 퀴즈는 저장(접수)은 하되 일반 게임 랜덤 출제에서 빠짐(playable=false, duplicate_of=원래 퀴즈)
import { createHash } from "node:crypto";
import { norm } from "./names.js";
import { select } from "./store.js";

const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 32);

export function contentKey(w) {
  return hash(
    [
      w.platform,
      (w.artists || []).map((a) => norm(a.name)).join(","),
      (w.songs || []).map((x) => norm(x.title)).join(","),
      (w.albums || []).map((x) => norm(x.title)).join(","),
    ].join("|")
  );
}

export const answerKey = (w) => hash(`${w.platform}|${norm(w.artists?.[0]?.name)}`);

// 이미 올라온 퀴즈 중 같은 결산(또는 같은 사람)을 찾음 → 가장 먼저 올라온 퀴즈 id, 없으면 null
export async function findDuplicate({ playerId, contentKey: ck, answerKey: ak, deviceKey, nickname }) {
  const others = (rows) => rows.filter((q) => q.player_id !== playerId).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const same = others(await select("quizzes", { content_key: ck }, "id,player_id,duplicate_of,created_at"));
  if (same.length) return same[0].duplicate_of || same[0].id;
  if (!deviceKey) return null;
  const nick = norm(nickname);
  const near = others(await select("quizzes", { device_key: deviceKey }, "id,player_id,nickname,answer_key,duplicate_of,created_at")).filter(
    (q) => q.answer_key === ak || (nick && norm(q.nickname) === nick)
  );
  return near.length ? near[0].duplicate_of || near[0].id : null;
}
