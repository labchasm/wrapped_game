// 확정된 결산 데이터 → 퀴즈(가린 단서 + 보기 4개) 생성
import { insert, select, upsertIgnore } from "./store.js";
import { lookupArtist, norm, resolveArtist, sameArtist } from "./artists.js";
import { buildClues } from "./clues.js";
export { buildClues };
import { hasAI, similarArtists } from "./ai.js";
import { answerKey, contentKey, findDuplicate } from "./dedupe.js";

const PLATFORMS = ["Spotify", "Apple Music", "Melon", "YouTube Music"];
const s = (v, n = 80) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const int = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));

// 브라우저에서 온 값 검증 / 정리
export function sanitizeWrapped(d) {
  const platform = PLATFORMS.includes(d?.platform) ? d.platform : null;
  const artists = (d?.artists || []).map((a) => ({ name: s(a?.name), temperature: platform === "Melon" ? int(a?.temperature) : null })).filter((a) => a.name).slice(0, 5);
  const songs = platform === "Melon" || platform === "YouTube Music" ? [] : (d?.songs || [])
    .map((x) => ({ title: s(x?.title), artist: s(x?.artist) || null, artist_guessed: !!x?.artist_guessed }))
    .filter((x) => x.title).slice(0, 5);
  const albums = platform === "Apple Music" ? (d?.albums || []).map((x) => ({ title: s(x?.title), artist: s(x?.artist) || null })).filter((x) => x.title).slice(0, 5) : [];
  const minutes = int(d?.minutes);
  return {
    platform,
    artists,
    songs,
    albums,
    minutes: minutes && minutes > 0 && minutes < 600000 ? minutes : null,
    genre: platform === "Spotify" ? s(d?.genre, 40) || null : null,
  };
}

export function validateWrapped(w) {
  if (!w.platform) return "플랫폼을 선택해 주세요.";
  if (w.artists.length < 3) return "1~3위 아티스트는 꼭 필요해요.";
  const names = w.artists.map((a) => norm(a.name));
  if (new Set(names).size !== names.length) return "같은 아티스트가 두 번 들어가 있어요.";
  return null;
}

// 데이터가 부족할 때 쓰는 예비 후보 (실존 확인은 똑같이 거침)
const FALLBACK = [
  "실리카겔", "새소년", "잔나비", "혁오", "검정치마", "한로로", "너드커넥션", "쏜애플", "데이먼스 이어", "카더가든",
  "백예린", "선우정아", "이찬혁", "DAY6", "QWER", "wave to earth", "The Black Skirts", "Balming Tiger",
  "The Strokes", "Arctic Monkeys", "Radiohead", "The 1975", "Oasis", "Phoenix", "Tame Impala", "Black Country, New Road",
  "Kid Milli", "pH-1", "BE'O", "Zion.T", "Crush", "DEAN", "NewJeans", "aespa", "IVE", "LE SSERAFIM",
];

// 다른 참여자 결산에서 "이 단서 아티스트들과 함께 들은" 아티스트 (동시 청취 기반)
async function poolCandidates(clueNames, excludeSubmissionId) {
  const items = await select("submission_items", { kind: "artist" }, "submission_id,name");
  const bySub = new Map();
  for (const it of items) {
    if (it.submission_id === excludeSubmissionId) continue;
    if (!bySub.has(it.submission_id)) bySub.set(it.submission_id, []);
    bySub.get(it.submission_id).push(it.name);
  }
  // 단서 아티스트와 함께 들은 횟수만 점수로 셈 (겹침이 없는 결산은 무시)
  const score = new Map();
  for (const names of bySub.values()) {
    const overlap = names.filter((n) => clueNames.some((c) => sameArtist(c, n))).length;
    if (!overlap) continue;
    for (const n of names) {
      const k = norm(n);
      const cur = score.get(k) || { name: n, score: 0 };
      cur.score += overlap;
      score.set(k, cur);
    }
  }
  // AI 가 있으면 확실한 동시 청취(점수 2 이상)만, 없으면 1 이상도 사용
  const min = hasAI() ? 2 : 1;
  for (const [k, v] of score) if (v.score < min) score.delete(k);
  return [...score.values()].sort((a, b) => b.score - a.score).map((x) => x.name);
}

const shuffle = (a) => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};

// 오답 3개: 동시 청취 풀에서 최대 1개 + AI 후보 + 예비 후보. 모두 애플 뮤직에서 실존 확인
// AI 오답 후보 요청 (실패하면 빈 목록 → 예비 목록 사용)
export const aiCandidates = (w) =>
  hasAI()
    ? similarArtists({ answer: w.artists[0]?.name, others: w.artists.slice(1).map((a) => a.name), genre: w.genre, platform: w.platform }).catch((e) => {
        console.warn("오답 후보 생성 실패, 예비 목록 사용:", e.message);
        return [];
      })
    : Promise.resolve([]);

// 빠르게: AI 요청은 미리 시작해 두고(ai), 애플 뮤직 확인은 앞쪽 후보 몇 개를 동시에 미리 보냄. 고르는 순서·규칙은 그대로
export async function pickDistractors(w, submissionId, { preset, ai } = {}) {
  const banned = w.artists.map((a) => a.name);
  const ok = (name, chosen) => !banned.some((b) => sameArtist(b, name)) && !chosen.some((c) => sameArtist(c.name, name));
  const chosen = [];
  const pending = new Map();
  const look = (name) => {
    const k = norm(name);
    if (!pending.has(k)) pending.set(k, lookupArtist(name).catch(() => ({ status: "error" })));
    return pending.get(k);
  };
  // trusted: 사람이 고른 후보(멤버 데이터)·실제 참여자 데이터·예비 목록 → 검색 실패해도 사용
  // AI 후보 → 애플 뮤직에서 "없음"으로 확인되면 버림 (검색 제한 등 오류일 땐 사용)
  const tryAdd = async (name, source, trusted) => {
    if (chosen.length >= 3 || !ok(name, chosen)) return;
    const found = await look(name);
    if (found.status === "notfound" && !trusted) return;
    const id = found.status === "found" ? found.id : `n:${norm(name)}`;
    if (chosen.some((c) => c.id === id) || (found.status === "found" && !ok(found.name, chosen))) return;
    if (found.status === "found" && banned.some((b) => sameArtist(b, found.name))) return;
    chosen.push({ id, name, source });
  };

  for (const name of preset || []) await tryAdd(name, "preset", true);

  if (!preset) {
    const aiList = hasAI() ? ai || aiCandidates(w) : null;
    const pool = await poolCandidates(banned.slice(1), submissionId).catch(() => []);
    pool.slice(0, 2).forEach(look);
    for (const name of pool.slice(0, 6)) {
      if (chosen.length >= (hasAI() ? 1 : 3)) break; // AI 가 없으면 참여자 데이터에서 더 많이 가져옴
      await tryAdd(name, "pool", true);
    }
    if (aiList) {
      const names = await aiList;
      names.filter((n) => ok(n, chosen)).slice(0, 4).forEach(look);
      for (const name of names) await tryAdd(name, "ai", false);
    }
    for (const name of shuffle(FALLBACK)) await tryAdd(name, "fallback", true);
  }
  if (chosen.length < 3) throw new Error("오답 보기를 3개 만들지 못했어요.");
  return chosen;
}

// 결산 저장 + 퀴즈 생성 (한 번에)
export async function createSubmissionAndQuiz({ player, wrapped, nickname, consentGame, consentContent, follower = false, isMember = false, presetDistractors, image = null, aiNames = [], device = null }) {
  // 사용자가 직접 입력·수정한 아티스트가 애플 뮤직에서 검색되지 않으면 공유 링크로만 풀리게 (일반 게임 출제 제외)
  // - AI가 결산 사진에서 읽은 그대로인 이름(aiNames, 서버 서명으로 확인)은 검사하지 않음
  // - 검색 제한(error)은 확인을 못 한 것이라 제외하지 않음. 멤버 데이터는 운영자가 확인했으므로 제외 안 함
  const ai = presetDistractors ? null : aiCandidates(wrapped); // 가장 오래 걸리는 AI 요청을 먼저 시작
  const artistRefs = await Promise.all(wrapped.artists.map((a) => resolveArtist(a.name)));
  const fromAI = new Set(aiNames);
  const unverified = isMember ? [] : wrapped.artists.filter((a, i) => !fromAI.has(a.name.trim()) && artistRefs[i].status === "notfound").map((a) => a.name);

  const [sub] = await insert("submissions", {
    player_id: player.id,
    platform: wrapped.platform,
    year: 2026,
    minutes: wrapped.minutes,
    genre: wrapped.genre,
    is_member: isMember,
    consent_game: !!consentGame,
    consent_content: !!consentContent,
    // raw: 확인한 결산 + 관리용 표시 (review: 애플 뮤직에서 못 찾은 아티스트, follower: "랩캐즘 팔로워입니다!" 체크 — 자기 신고)
    raw: { ...wrapped, ...(unverified.length ? { review: { unverified } } : {}), ...(follower ? { follower: true } : {}), ...(device ? { device: device.label } : {}) },
  });

  await insert("submission_items", [
    ...wrapped.artists.map((a, i) => ({ submission_id: sub.id, kind: "artist", rank: i + 1, name: a.name, artist_id: artistRefs[i].id, temperature: a.temperature })),
    ...wrapped.songs.map((x, i) => ({ submission_id: sub.id, kind: "song", rank: i + 1, name: x.title, artist_name: x.artist, artist_guessed: !!x.artist_guessed })),
    ...wrapped.albums.map((x, i) => ({ submission_id: sub.id, kind: "album", rank: i + 1, name: x.title, artist_name: x.artist })),
  ]);

  const distractors = await pickDistractors(wrapped, sub.id, { preset: presetDistractors, ai });
  await upsertIgnore("artists", distractors.map((d) => ({ id: d.id, name: d.name })));

  // 같은 결산이 이미 있으면(다른 브라우저에서 다시 올린 경우 등) 접수는 하되 일반 게임에는 안 냄
  const keys = { content_key: contentKey(wrapped), answer_key: answerKey(wrapped), device_key: device?.key || null };
  const duplicateOf = await findDuplicate({ playerId: player.id, contentKey: keys.content_key, answerKey: keys.answer_key, deviceKey: keys.device_key, nickname });

  const [quiz] = await insert("quizzes", {
    submission_id: sub.id,
    player_id: player.id,
    nickname: nickname || null,
    platform: wrapped.platform,
    is_member: isMember,
    playable: !!consentGame && !unverified.length && !duplicateOf,
    ...keys,
    duplicate_of: duplicateOf,
    clues: image ? { ...buildClues(wrapped), image } : buildClues(wrapped),
  });
  const options = shuffle([
    { artist_id: artistRefs[0].id, name: wrapped.artists[0].name, is_correct: true, source: "answer" },
    ...distractors.map((d) => ({ artist_id: d.id, name: d.name, is_correct: false, source: d.source })),
  ]).map((o, i) => ({ ...o, quiz_id: quiz.id, sort: i }));
  await insert("quiz_options", options);
  return quiz;
}

// 화면에 보낼 퀴즈 (정답 정보 없음)
export function publicClues(clues) {
  if (!clues) return clues;
  const { reports_from, admin_unlisted, ...c } = clues; // 운영자 대시보드용 표시 (화면엔 안 보냄)
  if (!c.image || !c.image_off) return c;
  const { image, image_off, image_kept, ...rest } = c;
  return rest;
}

export function publicQuiz(quiz, options) {
  return {
    id: quiz.id,
    nickname: quiz.nickname,
    platform: quiz.platform,
    isMember: quiz.is_member,
    // 사진 문제를 글자형으로 바꾼 퀴즈(주인이 바꿈 / 신고가 쌓여 자동)는 사진을 빼고 글자 단서만 보냄
    clues: publicClues(quiz.clues),
    // 보기 순서는 만들 때 한 번 섞어 둔 sort 그대로 (스토리 이미지·링크·게임 어디서 봐도 A~D가 같게)
    options: options.filter((o) => o.quiz_id === quiz.id).sort((a, b) => a.sort - b.sort).map((o) => ({ id: o.id, name: o.name })),
  };
}
