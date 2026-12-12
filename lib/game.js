// 출제 · 채점 · 랭킹
import { DuplicateError, insert, select, selectOne, update } from "./store.js";
import { publicQuiz } from "./quiz.js";

export const FIRST_GAME_SIZE = 5;
const CACHE_MS = 30_000;

// 여러 사람이 같이 쓰는 무거운 조회(전체 퀴즈 목록, 응답 수, 랭킹)는 서버 인스턴스마다 30초 캐시.
// 문제를 낼 때마다 DB 전체를 읽으면 사람이 늘수록 느려지고 전송량 한도를 금방 넘김.
const cache = new Map();
function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.p;
  const p = fn().catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { at: Date.now(), p });
  return p;
}

// ---------- 플레이어 ----------
export const COOKIE = "wg_player";
const newSecret = () => crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);

export async function findPlayer(secret) {
  if (!secret || typeof secret !== "string" || secret.length > 80) return null;
  return selectOne("players", { secret });
}
export async function createPlayer({ nickname = null, isMember = false, deviceKey = null, device = null } = {}) {
  const [p] = await insert("players", { id: crypto.randomUUID(), secret: newSecret(), nickname, is_member: isMember, device_key: deviceKey, device });
  return p;
}

// ---------- 출제 ----------
function answerCounts() {
  return cached("answerCounts", async () => {
    const rows = await select("answers", {}, "quiz_id");
    const m = new Map();
    for (const r of rows) m.set(r.quiz_id, (m.get(r.quiz_id) || 0) + 1);
    return m;
  });
}

// 출제 후보용: 필요한 칸만 (단서 jsonb는 빼고)
const playableQuizzes = () => cached("playable", () => select("quizzes", { playable: true }, "id,player_id,content_key,duplicate_of,created_at"));

// 응답 수가 적고 최근에 올라온 퀴즈일수록 자주 나오게. 같은 결산(content_key)은 한 번에 하나만
function weightedPick(list, counts, n) {
  const pool = list.map((q) => ({ q, w: 1 / (1 + (counts.get(q.id) || 0)) + (Date.now() - Date.parse(q.created_at) < 864e5 ? 0.5 : 0) }));
  const out = [];
  const keys = new Set();
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    const i = pool.findIndex((x) => (r -= x.w) <= 0);
    const q = pool.splice(i < 0 ? pool.length - 1 : i, 1)[0].q;
    if (q.content_key && keys.has(q.content_key)) continue;
    if (q.content_key) keys.add(q.content_key);
    out.push(q);
  }
  return out;
}

// 이 사람에게 내면 안 되는 퀴즈 가리기
// - 내 퀴즈, 내가 다른 브라우저에서 올린 같은 결산(duplicate_of 로 연결됨)
// - 이미 푼 퀴즈, 그리고 푼 퀴즈와 내용이 똑같은 퀴즈 (같은 결산이 두 번 올라온 경우)
async function blockerFor(player) {
  const [own, mine] = await Promise.all([
    select("quizzes", { player_id: player.id }, "id,content_key,duplicate_of"),
    select("answers", { player_id: player.id }, "quiz_id"),
  ]);
  const done = new Set(mine.map((a) => a.quiz_id));
  const ownIds = new Set(own.map((q) => q.id));
  const blockedIds = new Set([...ownIds, ...own.map((q) => q.duplicate_of).filter(Boolean)]);
  // 푼 퀴즈의 content_key: 출제 후보 캐시에 있으면 그걸 쓰고, 없는 것(공유 링크 전용 등)만 100개씩 나눠 조회
  const known = new Map((await playableQuizzes()).map((q) => [q.id, q]));
  const answered = [...done].filter((id) => known.has(id)).map((id) => known.get(id));
  const unknown = [...done].filter((id) => !known.has(id));
  for (let i = 0; i < unknown.length; i += 100) answered.push(...(await select("quizzes", { id: { in: unknown.slice(i, i + 100) } }, "content_key")));
  const blockedKeys = new Set([...own, ...answered].map((q) => q.content_key).filter(Boolean));
  const allowed = (q) =>
    q.player_id !== player.id &&
    !done.has(q.id) &&
    !blockedIds.has(q.id) &&
    !(q.duplicate_of && (ownIds.has(q.duplicate_of) || blockedIds.has(q.duplicate_of))) &&
    !(q.content_key && blockedKeys.has(q.content_key));
  return { done, allowed };
}

async function eligibleQuizzes(player, blocker) {
  const [quizzes, b] = await Promise.all([playableQuizzes(), blocker || blockerFor(player)]);
  return { list: quizzes.filter(b.allowed), done: b.done };
}

async function ensureFirstGame(player, blocker) {
  const fg = await selectOne("first_games", { player_id: player.id });
  if (fg) return fg;
  const [{ list }, counts] = await Promise.all([eligibleQuizzes(player, blocker), answerCounts()]);
  const ids = weightedPick(list, counts, FIRST_GAME_SIZE).map((q) => q.id);
  if (!ids.length) return null;
  try {
    const [row] = await insert("first_games", { player_id: player.id, quiz_ids: ids, done: false });
    return row;
  } catch (e) {
    if (e instanceof DuplicateError) return selectOne("first_games", { player_id: player.id });
    throw e;
  }
}

async function loadPublic(quizId) {
  const [quiz, options] = await Promise.all([selectOne("quizzes", { id: quizId }), select("quiz_options", { quiz_id: quizId })]);
  return quiz ? publicQuiz(quiz, options) : null;
}

export async function nextQuestion(player, retry = false) {
  const blocker = await blockerFor(player);
  const fg = await ensureFirstGame(player, blocker);
  if (!fg) return { mode: "empty" };
  const { done } = blocker;

  if (!fg.done) {
    // 출제 예정이던 퀴즈가 삭제됐거나, 이제 보니 내 결산·이미 푼 결산과 같은 퀴즈면 목록에서 빼고 새 문제로 채움
    const rows = await select("quizzes", { id: { in: fg.quiz_ids } }, "id,player_id,content_key,duplicate_of");
    const byId = new Map(rows.map((q) => [q.id, q]));
    const keep = fg.quiz_ids.filter((id) => byId.has(id) && (done.has(id) || blocker.allowed(byId.get(id))));
    if (keep.length !== fg.quiz_ids.length) {
      const [{ list }, counts] = await Promise.all([eligibleQuizzes(player, blocker), answerCounts()]);
      const keepKeys = new Set(keep.map((id) => byId.get(id).content_key).filter(Boolean));
      const fresh = list.filter((q) => !keep.includes(q.id) && !(q.content_key && keepKeys.has(q.content_key)));
      fg.quiz_ids = [...keep, ...weightedPick(fresh, counts, FIRST_GAME_SIZE - keep.length).map((q) => q.id)];
      await update("first_games", { player_id: player.id }, { quiz_ids: fg.quiz_ids });
    }
    const remaining = fg.quiz_ids.filter((id) => !done.has(id));
    if (remaining.length) {
      return {
        mode: "first",
        index: fg.quiz_ids.length - remaining.length + 1,
        total: fg.quiz_ids.length,
        quiz: await loadPublic(remaining[0]),
      };
    }
    if (fg.quiz_ids.length) await finishFirstGame(player, fg); // 공유 링크로 이미 다 푼 경우 등
    else return { mode: "empty" };
  }

  const [{ list }, counts] = await Promise.all([eligibleQuizzes(player, blocker), answerCounts()]);
  if (!list.length) return { mode: "empty", firstDone: true };
  const [q] = weightedPick(list, counts, 1);
  const quiz = await loadPublic(q.id);
  if (!quiz) {
    // 캐시에 남아 있던, 방금 삭제된 퀴즈 → 목록을 새로 읽고 한 번 더
    if (retry) return { mode: "empty", firstDone: true };
    cache.delete("playable");
    return nextQuestion(player, true);
  }
  return { mode: "extra", remaining: list.length, quiz };
}

// ---------- 맛보기 (업로드 없이 몇 문제) ----------
// 친구 공유 링크로 와서 한 문제 푼 사람이 결산을 올리기 전에 다른 사람 문제를 조금 더 풀어보게 함.
// 답은 route "share" 로 저장 → 랭킹(일반 게임 응답)에는 안 들어가고, 나중에 결산을 올리면 이미 푼 문제는 다시 안 나옴
export const TASTE_SIZE = 3;
export const TASTE_MAX_ANSWERS = 12; // 업로드 없이 끝없이 풀지 않게 (공유 링크 여러 개 + 맛보기 정도)

export async function tasteQuestion(player) {
  const blocker = await blockerFor(player);
  const [{ list }, counts] = await Promise.all([eligibleQuizzes(player, blocker), answerCounts()]);
  const [q] = weightedPick(list, counts, 1);
  const quiz = q ? await loadPublic(q.id) : null;
  return quiz ? { mode: "taste", quiz } : { mode: "empty" };
}

// ---------- 채점 ----------
function distributionOf(options, answers) {
  const total = answers.length;
  return {
    total,
    options: [...options]
      .sort((a, b) => a.sort - b.sort)
      .map((o) => {
        const n = answers.filter((a) => a.option_id === o.id).length;
        return { id: o.id, name: o.name, isCorrect: o.is_correct, count: n, pct: total ? Math.round((n / total) * 100) : 0 };
      }),
  };
}

export async function quizDistribution(quizId) {
  const [options, answers] = await Promise.all([select("quiz_options", { quiz_id: quizId }), select("answers", { quiz_id: quizId }, "option_id")]);
  return distributionOf(options, answers);
}

// 서버와 DB 사이를 오가는 횟수를 줄이려고, 서로 기다릴 필요 없는 조회·저장은 한꺼번에 보냄 (왕복 2번)
export async function submitAnswer(player, { quizId, optionId, ms, route }) {
  const [quiz, options, fg] = await Promise.all([
    selectOne("quizzes", { id: quizId }, "id,player_id,nickname"),
    select("quiz_options", { quiz_id: quizId }),
    selectOne("first_games", { player_id: player.id }),
  ]);
  const option = options.find((o) => o.id === optionId);
  if (!quiz) return { error: "문제를 찾을 수 없어요.", status: 404 };
  if (quiz.player_id === player.id) return { error: "내 퀴즈는 풀 수 없어요.", status: 400 };
  if (!option) return { error: "보기가 올바르지 않아요.", status: 400 };

  const row = {
    player_id: player.id,
    quiz_id: quizId,
    option_id: optionId,
    is_correct: option.is_correct,
    ms: Number.isFinite(ms) ? Math.max(0, Math.min(Math.round(ms), 36e5)) : null,
    route: route === "share" ? "share" : "game",
  };
  const inFirstGame = !!(fg && !fg.done && fg.quiz_ids.includes(quizId));
  const [duplicate, answers, mine] = await Promise.all([
    insert("answers", row).then(
      () => false,
      (e) => {
        if (e instanceof DuplicateError) return true; // 이미 푼 문제: 점수는 그대로, 결과만 보여줌
        throw e;
      }
    ),
    select("answers", { quiz_id: quizId }, "player_id,option_id,is_correct"),
    inFirstGame ? select("answers", { player_id: player.id }, "quiz_id,is_correct,route") : null,
  ]);
  // 저장과 동시에 읽어서 방금 낸 답이 들어 있을 수도, 없을 수도 있음 → 내 답은 빼고 한 번만 더함
  const prev = duplicate ? answers.find((a) => a.player_id === player.id) : null;
  const all = [...answers.filter((a) => a.player_id !== player.id), prev || row];
  let firstGame = null;
  if (inFirstGame) {
    const myRows = [...mine.filter((a) => a.quiz_id !== quizId), prev ? { ...prev, quiz_id: quizId, route: row.route } : row];
    const done = new Set(myRows.map((a) => a.quiz_id));
    if (fg.quiz_ids.every((id) => done.has(id))) firstGame = await finishFirstGame(player, fg, myRows);
  }
  return {
    correct: prev ? prev.is_correct : option.is_correct,
    chosenId: prev ? prev.option_id : optionId,
    duplicate,
    owner: quiz.nickname,
    distribution: distributionOf(options, all),
    firstGameFinished: !!firstGame,
  };
}

// ---------- 랭킹 ----------
// 랭킹 점수 = 누적 정답 수 × 누적 정답률 (일반 게임 응답만, 첫 게임 완료자만)
export const rankScore = (c, n) => (n ? (c * c) / n : 0);

// 유효한 순위가 있으면 첫 참여자부터 표시. 동점 처리와 기존 올림 규칙은 유지.
export function topPercent(rank,count) {
  if (!Number.isSafeInteger(rank) || !Number.isSafeInteger(count) || count < 1 || rank < 1 || rank > count) return null;
  return Math.max(1, Math.ceil((rank / count) * 100));
}

export function leaderboard({ fresh = false } = {}) {
  if (fresh) cache.delete("leaderboard");
  return cached("leaderboard", computeLeaderboard);
}

async function computeLeaderboard() {
  const [games, answers] = await Promise.all([select("first_games", { done: true }, "player_id"), select("answers", { route: "game" }, "player_id,is_correct")]);
  const ranked = new Set(games.map((g) => g.player_id));
  const stats = new Map();
  for (const a of answers) {
    if (!ranked.has(a.player_id)) continue;
    const s = stats.get(a.player_id) || { c: 0, n: 0 };
    s.n += 1;
    if (a.is_correct) s.c += 1;
    stats.set(a.player_id, s);
  }
  for (const id of ranked) if (!stats.has(id)) stats.set(id, { c: 0, n: 0 });
  return stats;
}

function rankOf(stats, playerId) {
  const me = stats.get(playerId);
  if (!me) return null;
  const myScore = rankScore(me.c, me.n);
  let higher = 0;
  for (const s of stats.values()) if (rankScore(s.c, s.n) > myScore + 1e-9) higher += 1;
  const count = stats.size;
  const rank = higher + 1;
  return {
    rank,
    count,
    score: Math.round(myScore * 10) / 10,
    correct: me.c,
    answered: me.n,
    topPercent: topPercent(rank, count),
    average: null,
  };
}

// 첫 게임 끝: 점수와 그 순간 순위를 저장
// 랭킹은 30초 캐시를 쓰고 내 기록만 방금 값으로 넣음 (전체 응답을 새로 읽지 않아 빠름)
async function finishFirstGame(player, fg, mine = null) {
  const answers = mine || (await select("answers", { player_id: player.id }, "quiz_id,is_correct,route"));
  const inGame = answers.filter((a) => fg.quiz_ids.includes(a.quiz_id));
  const correct = inGame.filter((a) => a.is_correct).length;
  const game = answers.filter((a) => a.route === "game");
  const stats = new Map(await leaderboard());
  stats.set(player.id, { c: game.filter((a) => a.is_correct).length, n: game.length });
  const r = rankOf(stats, player.id);
  await update("first_games", { player_id: player.id }, {
    done: true, correct, total: fg.quiz_ids.length, finished_at: new Date().toISOString(),
    rank: r?.rank ?? null, ranked_count: r?.count ?? null,
  });
  cache.delete("leaderboard");
  return { correct, total: fg.quiz_ids.length };
}

// ---------- 내 정보 ----------
export async function playerSummary(player) {
  const [fg, quizzes, cachedStats] = await Promise.all([
    selectOne("first_games", { player_id: player.id }),
    select("quizzes", { player_id: player.id }),
    leaderboard(),
  ]);
  // 다른 서버 인스턴스의 캐시에는 방금 완료한 플레이어가 없을 수 있음.
  let stats = fg?.done && !cachedStats.has(player.id) ? await leaderboard({ fresh: true }) : cachedStats;
  // 랭킹은 30초 캐시라, 첫 게임 뒤 문제를 더 풀면 내 기록이 늦게 반영됨 → 내 기록만 지금 값으로 바꿔 넣음
  if (fg?.done) {
    const mine = await select("answers", { player_id: player.id, route: "game" }, "is_correct");
    stats = new Map(stats);
    stats.set(player.id, { c: mine.filter((a) => a.is_correct).length, n: mine.length });
  }
  const sub = quizzes[0] ? await selectOne("submissions", { id: quizzes[0].submission_id }, "consent_game,raw") : null;
  const quiz = quizzes[0] || null;
  const games = [...stats.values()];
  const avgCorrect = games.length ? games.reduce((s, g) => s + (g.n ? g.c / g.n : 0), 0) / games.length : null;

  let firstGame = null;
  if (fg?.done) {
    firstGame = {
      correct: fg.correct,
      total: fg.total,
      rank: fg.rank,
      rankedCount: fg.ranked_count,
      topPercent: topPercent(fg.rank, fg.ranked_count),
    };
  }
  const ranking = rankOf(stats, player.id);
  if (ranking) ranking.average = avgCorrect == null ? null : Math.round(avgCorrect * 100);

  let myQuiz = null;
  if (quiz) {
    const options = await select("quiz_options", { quiz_id: quiz.id });
    const dist = await quizDistribution(quiz.id);
    const correctOpt = dist.options.find((o) => o.isCorrect);
    const top = [...dist.options].sort((a, b) => b.count - a.count)[0];
    myQuiz = {
      ...publicQuiz(quiz, options),
      answer: correctOpt?.name,
      playable: quiz.playable,
      // 일반 게임에 안 나오는 이유: consent(출제 미동의) / unverified(애플 뮤직에서 못 찾은 아티스트) / duplicate(같은 결산이 이미 있음)
      unlistedReason: quiz.playable ? null : quiz.clues?.admin_unlisted ? "admin" : !sub?.consent_game ? "consent" : sub?.raw?.review?.unverified?.length ? "unverified" : quiz.duplicate_of ? "duplicate" : "consent",
      // 사진 문제: hasImage(사진 있음) / imageOff(지금 글자형: owner=내가 바꿈, reports=신고가 쌓여 자동)
      hasImage: !!quiz.clues?.image,
      imageOff: quiz.clues?.image ? quiz.clues.image_off || null : null,
      distribution: dist,
      correctRate: dist.total ? correctOpt.pct : null,
      mostPicked: dist.total ? top.name : null,
    };
  }
  return {
    nickname: player.nickname,
    secret: player.secret,
    firstGame: fg ? { started: true, done: !!fg.done, ...(firstGame || {}) } : null,
    ranking,
    myQuiz,
  };
}
