// 출제 · 채점 · 랭킹
import { DuplicateError, insert, select, selectOne, update } from "./store.js";
import { publicQuiz } from "./quiz.js";
import { norm } from "./names.js";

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
const RANK_MIN = () => Number(process.env.RANK_MIN_PLAYERS || 30);

// ---------- 플레이어 ----------
export const COOKIE = "wg_player";
const newSecret = () => crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);

export async function findPlayer(secret) {
  if (!secret || typeof secret !== "string" || secret.length > 80) return null;
  return selectOne("players", { secret });
}
export async function createPlayer({ nickname = null, isMember = false } = {}) {
  const [p] = await insert("players", { id: crypto.randomUUID(), secret: newSecret(), nickname, is_member: isMember });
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

// 출제 후보용: 필요한 칸만 (단서 중 같은 결산인지 가릴 부분만)
const QUIZ_COLUMNS = "id,player_id,created_at,platform,artists:clues->artists,minutes:clues->minutes";
const playableQuizzes = () =>
  cached("playable", async () => (await select("quizzes", { playable: true }, QUIZ_COLUMNS)).map(withSig));

// 같은 결산 캡처를 여러 사람이 올리면(테스트, 친구 캡처 등) 내용이 똑같은 퀴즈가 여러 개 생김
// → 플랫폼 + 총 청취 분 + 2~5위 아티스트가 같으면 같은 문제로 보고 한 번만 냄
function withSig(q) {
  const artists = q.artists ?? q.clues?.artists ?? [];
  const minutes = q.minutes ?? q.clues?.minutes ?? "";
  const sig = [q.platform, minutes, ...artists.map((a) => norm(a?.name ?? a))].join("|");
  return { id: q.id, player_id: q.player_id, created_at: q.created_at, sig };
}

// 응답 수가 적고 최근에 올라온 퀴즈일수록 자주 나오게
function weightedPick(list, counts, n) {
  const pool = list.map((q) => ({ q, w: 1 / (1 + (counts.get(q.id) || 0)) + (Date.now() - Date.parse(q.created_at) < 864e5 ? 0.5 : 0) }));
  const out = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    const i = pool.findIndex((x) => (r -= x.w) <= 0);
    out.push(pool.splice(i < 0 ? pool.length - 1 : i, 1)[0].q);
  }
  return out;
}

async function eligibleQuizzes(player) {
  const [quizzes, mine, own] = await Promise.all([
    playableQuizzes(),
    select("answers", { player_id: player.id }, "quiz_id"),
    select("quizzes", { player_id: player.id }, QUIZ_COLUMNS),
  ]);
  const done = new Set(mine.map((a) => a.quiz_id));
  // 이미 푼 문제·내 퀴즈와 내용이 같은 퀴즈도 뺌
  const seen = new Set([...own.map((q) => withSig(q).sig), ...quizzes.filter((q) => done.has(q.id)).map((q) => q.sig)]);
  const list = [];
  for (const q of [...quizzes].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (q.player_id === player.id || done.has(q.id) || seen.has(q.sig)) continue;
    seen.add(q.sig); // 같은 내용은 먼저 올라온 하나만 후보로
    list.push(q);
  }
  return { list, done };
}

async function ensureFirstGame(player) {
  const fg = await selectOne("first_games", { player_id: player.id });
  if (fg) return fg;
  const [{ list }, counts] = await Promise.all([eligibleQuizzes(player), answerCounts()]);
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
  const [fg, mine] = await Promise.all([ensureFirstGame(player), select("answers", { player_id: player.id }, "quiz_id")]);
  if (!fg) return { mode: "empty" };
  const done = new Set(mine.map((a) => a.quiz_id));

  if (!fg.done) {
    // 출제 예정이던 퀴즈가 삭제됐으면 목록에서 뺌
    const alive = new Set((await select("quizzes", { id: { in: fg.quiz_ids } }, "id")).map((q) => q.id));
    if (alive.size !== fg.quiz_ids.length) {
      fg.quiz_ids = fg.quiz_ids.filter((id) => alive.has(id));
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
    await finishFirstGame(player, fg); // 공유 링크로 이미 다 푼 경우 등
  }

  const [{ list }, counts] = await Promise.all([eligibleQuizzes(player), answerCounts()]);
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

// ---------- 채점 ----------
export async function quizDistribution(quizId) {
  const [options, answers] = await Promise.all([select("quiz_options", { quiz_id: quizId }), select("answers", { quiz_id: quizId }, "option_id")]);
  const total = answers.length;
  return {
    total,
    options: options
      .sort((a, b) => a.sort - b.sort)
      .map((o) => {
        const n = answers.filter((a) => a.option_id === o.id).length;
        return { id: o.id, name: o.name, isCorrect: o.is_correct, count: n, pct: total ? Math.round((n / total) * 100) : 0 };
      }),
  };
}

export async function submitAnswer(player, { quizId, optionId, ms, route }) {
  const [quiz, option] = await Promise.all([
    selectOne("quizzes", { id: quizId }, "id,player_id,nickname"),
    selectOne("quiz_options", { id: optionId }),
  ]);
  if (!quiz) return { error: "문제를 찾을 수 없어요.", status: 404 };
  if (quiz.player_id === player.id) return { error: "내 퀴즈는 풀 수 없어요.", status: 400 };
  if (!option || option.quiz_id !== quizId) return { error: "보기가 올바르지 않아요.", status: 400 };

  let duplicate = false;
  try {
    await insert("answers", {
      player_id: player.id,
      quiz_id: quizId,
      option_id: optionId,
      is_correct: option.is_correct,
      ms: Number.isFinite(ms) ? Math.max(0, Math.min(Math.round(ms), 36e5)) : null,
      route: route === "share" ? "share" : "game",
    });
  } catch (e) {
    if (!(e instanceof DuplicateError)) throw e;
    duplicate = true; // 이미 푼 문제: 점수는 그대로, 결과만 보여줌
  }
  const prev = duplicate ? await selectOne("answers", { player_id: player.id, quiz_id: quizId }) : null;

  const [fg, mine, distribution] = await Promise.all([
    selectOne("first_games", { player_id: player.id }),
    select("answers", { player_id: player.id }, "quiz_id"),
    quizDistribution(quizId),
  ]);
  let firstGame = null;
  if (fg && !fg.done && fg.quiz_ids.includes(quizId)) {
    const done = new Set(mine.map((a) => a.quiz_id));
    if (fg.quiz_ids.every((id) => done.has(id))) firstGame = await finishFirstGame(player, fg);
  }
  return {
    correct: duplicate ? prev.is_correct : option.is_correct,
    chosenId: duplicate ? prev.option_id : optionId,
    duplicate,
    owner: quiz.nickname,
    distribution,
    firstGameFinished: !!firstGame,
  };
}

// ---------- 랭킹 ----------
// 랭킹 점수 = 누적 정답 수 × 누적 정답률 (일반 게임 응답만, 첫 게임 완료자만)
export const rankScore = (c, n) => (n ? (c * c) / n : 0);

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
    topPercent: count >= RANK_MIN() ? Math.max(1, Math.ceil((rank / count) * 100)) : null,
    average: null,
  };
}

async function finishFirstGame(player, fg) {
  const answers = await select("answers", { player_id: player.id });
  const inGame = answers.filter((a) => fg.quiz_ids.includes(a.quiz_id));
  const correct = inGame.filter((a) => a.is_correct).length;
  await update("first_games", { player_id: player.id }, { done: true, correct, total: fg.quiz_ids.length, finished_at: new Date().toISOString() });
  const r = rankOf(await leaderboard({ fresh: true }), player.id);
  await update("first_games", { player_id: player.id }, { rank: r?.rank ?? null, ranked_count: r?.count ?? null });
  return { correct, total: fg.quiz_ids.length };
}

// ---------- 내 정보 ----------
export async function playerSummary(player) {
  const [fg, quizzes, stats] = await Promise.all([
    selectOne("first_games", { player_id: player.id }),
    select("quizzes", { player_id: player.id }),
    leaderboard(),
  ]);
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
      topPercent: fg.ranked_count >= RANK_MIN() && fg.rank ? Math.max(1, Math.ceil((fg.rank / fg.ranked_count) * 100)) : null,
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
      // 일반 게임에 안 나오는 이유: consent(출제 미동의) / unverified(애플 뮤직에서 못 찾은 아티스트)
      unlistedReason: quiz.playable ? null : sub?.raw?.review?.unverified?.length && sub.consent_game ? "unverified" : "consent",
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
