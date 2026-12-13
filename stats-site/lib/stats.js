// 랩캐즘 팀 성과 대시보드 숫자 계산 (서버 전용)
// 게임 DB 테이블을 통째로 읽어 여기서 셉니다. 참여자가 수만 명이 되면 DB 집계(SQL 함수)로 바꾸는 게 좋음
// 빼는 것: 배포 확인용 기록(path '/deploy-check'), 랩캐즘 멤버
import { select } from "./db.js";
import { channelOf, excludeInternal, buildAnalytics } from "./analytics-v2.js";
import { buildOverview } from "./overview.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const KST = 9 * 60 * 60 * 1000;
export const kstDate = (iso) => new Date(new Date(iso).getTime() + KST).toISOString().slice(0, 10);

const COUNTRY = { KR: "한국", JP: "일본", US: "미국", CN: "중국", TW: "대만", HK: "홍콩", SG: "싱가포르", CA: "캐나다", AU: "호주", GB: "영국", DE: "독일", FR: "프랑스", VN: "베트남", TH: "태국" };
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
const uniq = (rows, key = "visitor") => new Set(rows.map((r) => r[key]).filter(Boolean));
const top = (map, n = 10) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
const bump = (map, k, by = 1) => map.set(k, (map.get(k) || 0) + by);

// 유입 표시: utm_source > 들어온 사이트 > 직접
// 인스타 링크에 붙이는 utm_medium 값 → 대시보드 이름 (링크 만드는 법은 stats-site/README.md)
const IG_MEDIUM = { story: "스토리", post: "게시물", bio: "프로필 링크", reel: "릴스", dm: "DM", ad: "광고" };

// 게임의 공유 버튼이 붙이는 표시 (utm_medium=share, utm_source=아래 값)
const SHARE_SRC = { kakao: "카카오톡", threads: "스레드", x: "X(트위터)", story: "인스타 스토리", copy: "링크 복사" };
// 주소·이전 사이트 정보가 없을 때, 어느 앱 안에서 열었는지로 추정
const APP_SRC = [[/카카오톡 앱/, "카카오톡 (앱 안에서 열림)"], [/스레드 앱/, "스레드 (앱 안에서 열림)"], [/페이스북 앱/, "페이스북 (앱 안에서 열림)"]];

function source(props = {}) {
  const s = props.utm_source || props.ref || "";
  if ((props.utm_medium || "").toLowerCase() === "share") return `친구 공유 · ${SHARE_SRC[props.utm_source] || props.utm_source || "?"}`;
  if (/instagram|^ig$/i.test(props.utm_source || "")) {
    const m = (props.utm_medium || "").toLowerCase();
    return `인스타그램 · ${IG_MEDIUM[m] || m || "경로 표시 없음"}`;
  }
  // utm 없이 인스타 앱 안에서 열린 경우 (링크 스티커·프로필 링크 등, 어느 쪽인지는 모름)
  if (/instagram/i.test(s) || (!s && /인스타 앱/.test(props.device || ""))) return "인스타그램 · 어디서 왔는지 모름";
  if (!s) for (const [re, name] of APP_SRC) if (re.test(props.device || "")) return name;
  if (!s) return "직접·앱 안 (알 수 없음)";
  if (/kakao/i.test(s)) return "카카오톡";
  if (/t\.co$|twitter|x\.com/i.test(s)) return "X(트위터)";
  if (/google/i.test(s)) return "구글";
  if (/naver/i.test(s)) return "네이버";
  if (/threads/i.test(s)) return "스레드";
  return s;
}

// 단서(jsonb) 전체는 무거워서 사진 여부·글자형 전환 여부만 꺼냄 (로컬 JSON 모드는 clues 째로 옴)
const QUIZ_COLUMNS = "id,player_id,nickname,platform,is_member,playable,duplicate_of,submission_id,created_at,image_url:clues->image->>url,image_off:clues->>image_off,admin_unlisted:clues->>admin_unlisted";
const REPORT_REASON = { answer_visible: "정답 보임", misread: "잘못 읽음", other: "기타" };
const IMAGE_STATE = { reports: "글자형 (신고로 자동)", owner: "글자형 (주인이 바꿈)", admin: "글자형 (운영자가 바꿈)" };

export async function computeStats({ days = 14, range = "all", from, to } = {}) {
  const [rawEvents, players, quizzes, rawAnswers, games, submissions] = await Promise.all([
    select("events", {}, "id,visitor,player_id,name,path,props,created_at"),
    select("players", {}, "id,is_member"),
    select("quizzes", {}, QUIZ_COLUMNS),
    select("answers", {}, "player_id,quiz_id,is_correct,ms,route,created_at"),
    select("first_games", {}, "player_id,done,correct,total,created_at,finished_at"),
    select("submissions", {}, "id,consent_game,consent_content,raw,is_member"),
  ]);

  const {member,events:filtered}=excludeInternal(rawEvents,players,quizzes);
  const events=filtered.sort((a,b)=>a.created_at.localeCompare(b.created_at));
  const answers=rawAnswers.filter(a=>!member.has(a.player_id));
  const byName = (n) => events.filter((e) => e.name === n);
  const visits = byName("visit");
  const userQuizzes = quizzes.filter((q) => !q.is_member && !member.has(q.player_id));
  const makers = uniq(userQuizzes, "player_id");

  // 방문자(브라우저) ↔ 플레이어 연결: 같은 기록에 둘 다 있는 경우
  const playersOf = new Map();
  for (const e of events) if (e.visitor && e.player_id) (playersOf.get(e.visitor) || playersOf.set(e.visitor, new Set()).get(e.visitor)).add(e.player_id);
  const visitorMade = (v) => [...(playersOf.get(v) || [])].some((p) => makers.has(p));

  // 방문자별 첫 방문
  const first = new Map();
  for (const e of visits) if (e.visitor && !first.has(e.visitor)) first.set(e.visitor, e);

  // ---------- 요약 ----------
  const visitors = uniq(visits);
  const sharers = new Set(events.filter((e) => (e.name === "story_make" && ["shared", "downloaded"].includes(e.props?.result)) || (e.name === "share_click" && ["kakao", "shared", "copied", "opened"].includes(e.props?.result)) || e.name === "link_copy").map((e) => e.player_id).filter((p) => makers.has(p)));
  const shareAnswers = answers.filter((a) => a.route === "share");
  const doneGames = games.filter((g) => g.done && !member.has(g.player_id));

  const summary = {
    visitors: visitors.size,
    makers: makers.size,
    sharers: sharers.size,
    shareRate: pct(sharers.size, makers.size),
    answers: answers.length,
    shareAnswers: shareAnswers.length,
    gamesDone: doneGames.length,
  };

  // ---------- 날짜별 (최근 N일) ----------
  const today = kstDate(new Date().toISOString());
  const dayKeys = Array.from({ length: days }, (_, i) => kstDate(new Date(new Date(today).getTime() - (days - 1 - i) * DAY_MS).toISOString()));
  const dayRows = new Map(dayKeys.map((d) => [d, { date: d, visitors: new Set(), quizzes: 0, answers: 0, shareAnswers: 0 }]));
  for (const e of visits) dayRows.get(kstDate(e.created_at))?.visitors.add(e.visitor);
  for (const q of userQuizzes) if (dayRows.has(kstDate(q.created_at))) dayRows.get(kstDate(q.created_at)).quizzes++;
  for (const a of answers) {
    const r = dayRows.get(kstDate(a.created_at));
    if (!r) continue;
    r.answers++;
    if (a.route === "share") r.shareAnswers++;
  }
  const daily = [...dayRows.values()].map((r) => ({ ...r, visitors: r.visitors.size }));

  // ---------- 업로드 퍼널 (방문자 기준) ----------
  const visitedPath = (test) => uniq(visits.filter((e) => test(e.path || "")));
  const named = (n) => uniq(byName(n));
  const madeVisitors = new Set([...visitors].filter(visitorMade));
  const uploadFunnel = [
    { name: "전체 방문", count: visitors.size },
    { name: "업로드 화면", count: visitedPath((p) => p === "/upload").size },
    { name: "사진 고름", count: named("upload_pick").size },
    { name: "인식 성공", count: named("extract_ok").size },
    { name: "확인 화면", count: visitedPath((p) => p === "/confirm").size },
    { name: "퀴즈 완성", count: madeVisitors.size },
  ];

  // ---------- 친구 링크 퍼널 ----------
  const linkFirst = [...first.values()].filter((e) => (e.path || "").startsWith("/q/")).map((e) => e.visitor);
  const linkSet = new Set(linkFirst);
  const sharePlayers = new Set(shareAnswers.map((a) => a.player_id));
  const inLink = (set) => linkFirst.filter((v) => set.has(v)).length;
  const answeredByEvent = named("share_answer");
  const answeredVisitors = new Set(linkFirst.filter((v) => answeredByEvent.has(v) || [...(playersOf.get(v) || [])].some((p) => sharePlayers.has(p))));
  const ctaVisitors = uniq(byName("cta_upload").filter((e) => e.props?.from === "shared"));
  const tasteVisitors = named("taste_start");
  const linkFunnel = [
    { name: "링크로 처음 옴", count: linkSet.size },
    { name: "문제 풂", count: answeredVisitors.size },
    { name: "'내 결산 올리고 시작하기' 누름", count: inLink(ctaVisitors), side: true },
    { name: "'업로드 없이 3문제' 누름", count: inLink(tasteVisitors), side: true },
    { name: "업로드 화면", count: inLink(visitedPath((p) => p === "/upload")) },
    { name: "내 퀴즈 완성", count: linkFirst.filter(visitorMade).length },
  ];

  // ---------- 유입 경로 ----------
  const srcAll = new Map();
  const srcMade = new Map();
  for (const e of first.values()) {
    const s = channelOf(e.props).label;
    bump(srcAll, s);
    if (visitorMade(e.visitor)) bump(srcMade, s);
  }
  const sources = top(srcAll, srcAll.size).map((r) => ({ ...r, made: srcMade.get(r.name) || 0 }));
  const firstPage = new Map();
  for (const e of first.values()) bump(firstPage, (e.path || "").startsWith("/q/") ? "친구 퀴즈 링크 (/q)" : e.path === "/" ? "홈" : e.path?.startsWith("/r/") ? "이어보기 링크" : e.path || "?");
  const landing = top(firstPage, 8);

  // ---------- 사진 인식 ----------
  const ext = new Map();
  for (const e of events) {
    if (e.name !== "extract_ok" && e.name !== "extract_fail") continue;
    const k = e.props?.platform || "?";
    const r = ext.get(k) || { name: k, ok: 0, fail: 0 };
    r[e.name === "extract_ok" ? "ok" : "fail"]++;
    ext.set(k, r);
  }
  const extract = [...ext.values()].map((r) => ({ ...r, rate: pct(r.ok, r.ok + r.fail) }));
  const manual = byName("manual_input").length;

  // ---------- 올라온 결산 ----------
  const subById = new Map(submissions.map((s) => [s.id, s]));
  const plat = new Map();
  for (const q of userQuizzes) bump(plat, q.platform);
  const subs = userQuizzes.map((q) => subById.get(q.submission_id)).filter(Boolean);
  const quizzesCreated = byName("quiz_created").filter((e) => !member.has(e.player_id));
  const uploads = {
    total: userQuizzes.length,
    platforms: top(plat, 5),
    photo: quizzesCreated.filter((e) => e.props?.photo === true).length,
    duplicate: userQuizzes.filter((q) => q.duplicate_of).length,
    consent: subs.filter((s) => s.consent_content).length,
    follower: subs.filter((s) => s.raw?.follower === true).length,
    deleted: byName("data_delete").length,
  };

  // ---------- 공유 행동 ----------
  const story = new Map();
  for (const e of byName("story_make")) bump(story, `${e.props?.from === "result" ? "결과 화면" : "내 퀴즈 화면"} · ${{ shared: "공유창", downloaded: "다운로드 요청", copied: "링크 복사", cancelled: "취소" }[e.props?.result] || e.props?.result || "?"}`);
  const friends = new Map();
  for (const e of byName("share_click")) bump(friends, { link: "링크 복사", kakao: "카카오톡", x: "X", threads: "스레드" }[e.props?.to] || e.props?.to || "?");
  const share = {
    story: top(story, 8),
    friends: top(friends, 5),
    linkCopy: byName("link_copy").length,
    ownerLinkCopy: byName("owner_link_copy").length,
  };

  // ---------- 랩캐즘 팔로우 버튼 ----------
  const FOLLOW_FROM = { home: "홈", result: "결과 화면", shared: "친구 퀴즈 화면", taste: "맛보기 끝" };
  const followFrom = new Map();
  for (const e of byName("follow_click")) bump(followFrom, FOLLOW_FROM[e.props?.from] || e.props?.from || "?");
  const follow = { clicks: byName("follow_click").length, people: named("follow_click").size, from: top(followFrom, 6) };

  // 퀴즈별 링크 효과
  const linkVisitors = new Map();
  for (const e of visits) {
    const m = (e.path || "").match(/^\/q\/([^/?#]+)/);
    if (m && e.visitor) (linkVisitors.get(m[1]) || linkVisitors.set(m[1], new Set()).get(m[1])).add(e.visitor);
  }
  const shareByQuiz = new Map();
  for (const a of shareAnswers) {
    const r = shareByQuiz.get(a.quiz_id) || { n: 0, ok: 0 };
    r.n++;
    if (a.is_correct) r.ok++;
    shareByQuiz.set(a.quiz_id, r);
  }
  // 퀴즈 링크로 처음 와서 자기 퀴즈까지 만든 사람 수 (퀴즈별)
  const madeByQuiz = new Map();
  for (const e of first.values()) {
    const m = (e.path || "").match(/^\/q\/([^/?#]+)/);
    if (m && visitorMade(e.visitor)) bump(madeByQuiz, m[1]);
  }
  const topQuizzes = userQuizzes
    .map((q) => ({ nickname: q.nickname || "(닉네임 없음)", platform: q.platform, visitors: linkVisitors.get(q.id)?.size || 0, made: madeByQuiz.get(q.id) || 0, answers: shareByQuiz.get(q.id)?.n || 0, correct: pct(shareByQuiz.get(q.id)?.ok || 0, shareByQuiz.get(q.id)?.n || 0) }))
    .filter((r) => r.visitors || r.answers)
    .sort((a, b) => b.visitors - a.visitors || b.answers - a.answers)
    .slice(0, 10);

  // ---------- 문제 신고 ("문제가 이상해요") ----------
  // 같은 사람(플레이어 → 방문자 → 접속 환경)이 여러 번 신고해도 1명으로 셈 (게임 lib/reports.js 와 같게)
  const quizById = new Map(quizzes.map((q) => [q.id, q]));
  // 운영자가 대시보드에서 고친 기록 (lib/admin.js). 마지막 "처리 완료" 뒤에 온 신고만 "새 신고"로 셈
  const adminByQuiz = new Map();
  const undone = new Set(rawEvents.filter((e) => e.name === "admin_quiz" && e.props?.undo_of).map((e) => e.props.undo_of));
  for (const e of rawEvents) {
    if (e.name !== "admin_quiz" || !e.props?.quiz_id || e.props.action === "undo" || undone.has(e.id)) continue;
    const list = adminByQuiz.get(e.props.quiz_id) || [];
    list.push(e);
    adminByQuiz.set(e.props.quiz_id, list);
  }
  const lastResolve = (id) => Math.max(0, ...(adminByQuiz.get(id) || []).filter((e) => e.props.action === "resolve").map((e) => Date.parse(e.created_at)));
  const reportsByQuiz = new Map();
  for (const e of byName("quiz_report")) {
    const id = e.props?.quiz_id;
    if (!id || !quizById.has(id)) continue;
    const r = reportsByQuiz.get(id) || { who: new Set(), reasons: new Map(), fresh: 0, last: "" };
    const who = e.player_id ? `p:${e.player_id}` : e.visitor ? `v:${e.visitor}` : `e:${e.created_at}`;
    if (r.who.has(who)) continue;
    r.who.add(who);
    bump(r.reasons, REPORT_REASON[e.props?.reason] || "기타");
    if (Date.parse(e.created_at) > lastResolve(id)) r.fresh++;
    if (e.created_at > r.last) r.last = e.created_at;
    reportsByQuiz.set(id, r);
  }
  const reported = [...reportsByQuiz.entries()]
    .map(([id, r]) => {
      const q = quizById.get(id);
      const photo = !!(q.image_url ?? q.clues?.image?.url);
      const off = q.image_off ?? q.clues?.image_off;
      const unlisted = !!(q.admin_unlisted ?? q.clues?.admin_unlisted);
      return {
        id,
        nickname: q.nickname || "(닉네임 없음)",
        platform: q.platform,
        count: r.who.size,
        fresh: r.fresh,
        last: r.last,
        reasons: [...r.reasons.entries()].map(([k, n]) => `${k} ${n}`).join(" · "),
        state: (!photo ? "글자 문제" : IMAGE_STATE[off] || "사진") + (unlisted ? " · 일반 게임에서 뺌" : ""),
      };
    })
    .sort((a, b) => (b.fresh > 0) - (a.fresh > 0) || b.fresh - a.fresh || b.last.localeCompare(a.last));

  // ---------- 게임 ----------
  const ms = answers.map((a) => a.ms).filter((x) => x > 0).sort((a, b) => a - b);
  const route = (r) => answers.filter((a) => a.route === r);
  const game = {
    started: games.filter((g) => !member.has(g.player_id)).length,
    done: doneGames.length,
    avgCorrect: doneGames.length ? Math.round((10 * doneGames.reduce((s, g) => s + (g.correct || 0), 0)) / doneGames.length) / 10 : null,
    avgTotal: doneGames.length ? Math.round((10 * doneGames.reduce((s, g) => s + (g.total || 0), 0)) / doneGames.length) / 10 : null,
    correctRate: { game: pct(route("game").filter((a) => a.is_correct).length, route("game").length), share: pct(shareAnswers.filter((a) => a.is_correct).length, shareAnswers.length) },
    medianSec: ms.length ? Math.round(ms[Math.floor(ms.length / 2)] / 100) / 10 : null,
  };

  // ---------- 재방문 ----------
  const daysOf = new Map();
  for (const e of visits) if (e.visitor) (daysOf.get(e.visitor) || daysOf.set(e.visitor, new Set()).get(e.visitor)).add(kstDate(e.created_at));
  const ret = new Map();
  for (const s of daysOf.values()) bump(ret, s.size >= 4 ? "4일 이상" : `${s.size}일`);
  const returning = {
    days: ["1일", "2일", "3일", "4일 이상"].map((name) => ({ name, count: ret.get(name) || 0 })),
    rate: pct([...daysOf.values()].filter((s) => s.size >= 2).length, daysOf.size),
    ownerLink: visitedPath((p) => p.startsWith("/r/")).size,
  };

  // ---------- 기기·나라 ----------
  const dev = new Map();
  const country = new Map();
  for (const e of first.values()) {
    bump(dev, e.props?.device || "?");
    bump(country, COUNTRY[e.props?.country] || e.props?.country || "알 수 없음");
  }

  return {
    overview: buildOverview({events,answers,quizzes:userQuizzes,games,submissions,member,first,range,from,to}),
    analytics: buildAnalytics({events,first,visitorMade,quizzes:userQuizzes}),
    updatedAt: new Date().toISOString(),
    summary,
    daily,
    uploadFunnel,
    linkFunnel,
    sources,
    landing,
    extract,
    manual,
    uploads,
    share,
    follow,
    topQuizzes,
    reported,
    game,
    returning,
    devices: top(dev, 8),
    countries: top(country, 6),
  };
}
