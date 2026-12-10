"use client";
// 랩캐즘 팀 성과 대시보드. 비밀번호(STATS_KEY)는 이 브라우저에만 저장
import { useCallback, useEffect, useRef, useState } from "react";
import "./stats.css";

const KEY = "wg_stats_key";
const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("ko-KR"));

// 신고된 문제 링크가 열리는 게임 사이트 주소
const GAME_URL = "https://wrapped-game-nu.vercel.app";

function Top() {
  return (
    <div className="top">
      <span className="brand"><span className="logo-box"><img src="/logo.svg" alt="" width={20} height={20} /></span>LAB CHASM</span>
      <span>GUESS MY NO.1. STATS</span>
    </div>
  );
}

async function load(key, days) {
  const res = await fetch(`/api/stats?days=${days}`, { headers: { "x-stats-key": encodeURIComponent(key) }, cache: "no-store" });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  return { ok: res.ok, status: res.status, data };
}

export default function Dashboard() {
  const [key, setKey] = useState("");
  const [input, setInput] = useState("");
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (k, d) => {
    setLoading(true);
    const r = await load(k, d);
    setLoading(false);
    if (!r.ok) {
      setError(r.data.error || "불러오지 못했어요.");
      if (r.status === 401) {
        localStorage.removeItem(KEY);
        setKey("");
      }
      return;
    }
    setError("");
    setData(r.data);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (!saved) return;
    setTimeout(() => {
      setKey(saved);
      refresh(saved, 14);
    }, 0);
  }, [refresh]);

  const login = (e) => {
    e.preventDefault();
    if (!input) return;
    localStorage.setItem(KEY, input);
    setKey(input);
    refresh(input, days);
  };

  if (!key)
    return (
      <>
        <Top />
        <main className="page">
          <h1>STATS</h1>
          <p className="muted small">랩캐즘 팀 성과 대시보드예요. 받은 비밀번호를 넣어 주세요.</p>
          <form className="stack" onSubmit={login}>
            <input className="st-input" type="password" value={input} onChange={(e) => setInput(e.target.value)} placeholder="비밀번호" autoFocus />
            <button className="btn" type="submit">보기</button>
          </form>
          {error && <p className="error">{error}</p>}
        </main>
      </>
    );

  return (
    <>
      <Top />
      <main className="page st">
        <div className="st-head">
          <h1>STATS</h1>
          <div className="st-ctrl">
            {[7, 14, 30].map((d) => (
              <button key={d} className={days === d ? "on" : ""} onClick={() => (setDays(d), refresh(key, d))}>{d}일</button>
            ))}
            <button onClick={() => refresh(key, days)} disabled={loading}>{loading ? "…" : "새로고침"}</button>
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        {!data ? <p className="muted">불러오는 중…</p> : <Body d={data} />}
        <button className="btn ghost small" onClick={() => (localStorage.removeItem(KEY), setKey(""), setData(null))}>로그아웃</button>
      </main>
    </>
  );
}

function Body({ d }) {
  const s = d.summary;
  return (
    <>
      <p className="muted small">숫자는 전체 기간 기준(7·14·30일은 날짜별 그래프에만 적용) · 랩캐즘 멤버·테스트 기록 제외 · {new Date(d.updatedAt).toLocaleString("ko-KR")} 기준</p>

      <Nav />

      <div className="st-tiles st-sec" id="summary">
        <Tile label="방문자" value={fmt(s.visitors)} note="브라우저 기준" />
        <Tile label="퀴즈 만든 사람" value={fmt(s.makers)} note={s.visitors ? `방문자의 ${pct(s.makers, s.visitors)}%` : ""} />
        <Tile label="공유한 사람" value={fmt(s.sharers)} note={s.shareRate != null ? `만든 사람의 ${s.shareRate}%` : ""} />
        <Tile label="링크로 푼 답" value={fmt(s.shareAnswers)} note={`전체 답 ${fmt(s.answers)}`} />
      </div>

      <Section id="daily" title="날짜별" hint="막대를 누르면 그날 숫자가 보여요 (한국 시간 기준)">
        <Daily rows={d.daily} field="visitors" label="방문자" />
        <Daily rows={d.daily} field="quizzes" label="퀴즈 완성" />
        <Daily rows={d.daily} field="shareAnswers" label="친구 링크에서 답함" />
      </Section>

      <Section id="upload" title="업로드 퍼널" hint="방문자 중 각 단계까지 온 사람 수. 다음 단계로 넘어간 비율은 오른쪽">
        <Funnel steps={d.uploadFunnel} />
      </Section>

      <Section id="link" title="친구 링크 퍼널" hint="친구 퀴즈 링크(/q)로 처음 들어온 사람 기준. 회색은 문제 푼 뒤 누른 버튼">
        <Funnel steps={d.linkFunnel} />
      </Section>

      <Section id="source" title="유입 경로" hint="첫 방문 기준. 랩캐즘 인스타에 올리는 링크 끝에 ?utm_source=instagram&utm_medium=story(스토리)·bio(프로필 링크)·post(게시물)를 붙이면 따로 세어져요">
        <Table head={["어디서", "방문자", "퀴즈 완성"]} rows={d.sources.map((r) => [r.name, fmt(r.count), `${fmt(r.made)} (${pct(r.made, r.count) ?? 0}%)`])} />
        <Bars rows={d.landing} title="첫 페이지" />
      </Section>

      <Section id="ocr" title="사진 인식">
        <Table head={["플랫폼", "성공", "실패", "성공률"]} rows={d.extract.map((r) => [r.name, fmt(r.ok), fmt(r.fail), r.rate != null ? `${r.rate}%` : "-"])} empty="아직 기록이 없어요" />
        <p className="muted small">사진 없이 직접 입력: {fmt(d.manual)}번</p>
      </Section>

      <Section id="subs" title="올라온 결산">
        <Bars rows={d.uploads.platforms} />
        <Table
          head={["항목", "수", "비율"]}
          rows={[
            ["사진 문제로 만들어짐", fmt(d.uploads.photo), pctText(d.uploads.photo, d.uploads.total)],
            ["같은 결산 중복", fmt(d.uploads.duplicate), pctText(d.uploads.duplicate, d.uploads.total)],
            ["콘텐츠 활용 동의", fmt(d.uploads.consent), pctText(d.uploads.consent, d.uploads.total)],
            ["랩캐즘 팔로워 체크", fmt(d.uploads.follower), pctText(d.uploads.follower, d.uploads.total)],
            ["내 데이터 삭제", fmt(d.uploads.deleted), ""],
          ]}
        />
      </Section>

      <Section id="share" title="공유 행동">
        <Bars rows={d.share.story} title="스토리 이미지 만들기" />
        {d.share.friends?.length > 0 && <Bars rows={d.share.friends} title="내 퀴즈 화면 공유 아이콘" />}
        <p className="muted small">퀴즈 링크 복사 {fmt(d.share.linkCopy)}번 · 이어보기 링크 복사 {fmt(d.share.ownerLinkCopy)}번</p>
      </Section>

      <Section id="follow" title="랩캐즘 팔로우 버튼" hint="'인스타그램 팔로우하기'를 누른 수. 실제로 팔로우했는지는 인스타에서 확인해야 해요">
        <p className="muted small">누른 사람 {fmt(d.follow?.people ?? 0)}명 · 누른 횟수 {fmt(d.follow?.clicks ?? 0)}번</p>
        <Bars rows={d.follow?.from ?? []} title="어디서 눌렀나" />
      </Section>

      <Section id="quizzes" title="링크가 많이 열린 퀴즈" hint="상위 10개. 퀴즈 만듦 = 이 링크로 처음 와서 자기 퀴즈까지 만든 사람">
        <Table head={["닉네임", "링크 방문", "답", "정답률", "퀴즈 만듦"]} rows={d.topQuizzes.map((r) => [`${r.nickname} · ${r.platform}`, fmt(r.visitors), fmt(r.answers), r.correct != null ? `${r.correct}%` : "-", fmt(r.made ?? 0)])} empty="아직 기록이 없어요" />
      </Section>

      <Section id="reports" title="신고된 문제" hint="게임에서 '문제가 이상해요'를 누른 수 (같은 사람은 1명). 사진 문제는 3명이 신고하면 자동으로 글자형이 돼요. 링크를 열면 지금 보이는 모습을 확인할 수 있어요">
        <Table
          head={["퀴즈", "신고", "이유", "지금 상태"]}
          rows={d.reported.map((r) => [
            <a key="a" href={`${GAME_URL}/q/${r.id}`} target="_blank" rel="noreferrer">{r.nickname} · {r.platform}</a>,
            `${fmt(r.count)}명`,
            r.reasons,
            r.state,
          ])}
          empty="아직 신고가 없어요"
        />
      </Section>

      <Section id="game" title="게임">
        <div className="st-tiles">
          <Tile label="첫 게임 완료" value={fmt(d.game.done)} note={`시작 ${fmt(d.game.started)}`} />
          <Tile label="평균 정답" value={d.game.avgCorrect ?? "-"} note={d.game.avgTotal ? `${d.game.avgTotal}문제 중` : ""} />
          <Tile label="정답률" value={d.game.correctRate.game != null ? `${d.game.correctRate.game}%` : "-"} note={`친구 링크 ${d.game.correctRate.share ?? "-"}%`} />
          <Tile label="답 고르는 시간" value={d.game.medianSec != null ? `${d.game.medianSec}초` : "-"} note="중간값" />
        </div>
      </Section>

      <Section id="return" title="재방문" hint="다른 날에 다시 온 방문자">
        <Bars rows={d.returning.days} />
        <p className="muted small">2일 이상 온 비율 {d.returning.rate ?? 0}% · 이어보기 링크로 다시 본 사람 {fmt(d.returning.ownerLink)}명</p>
      </Section>

      <Section id="device" title="기기 · 나라" hint="첫 방문 기준">
        <Bars rows={d.devices} />
        <Bars rows={d.countries} />
      </Section>
    </>
  );
}

const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
const pctText = (a, b) => (b ? `${pct(a, b)}%` : "-");

// 위쪽에 붙어 있는 칸 이동 메뉴. 지금 보고 있는 칸을 표시 (순서는 화면 순서와 같게)
const NAV = [["summary", "요약"], ["daily", "날짜별"], ["upload", "업로드"], ["link", "친구 링크"], ["source", "유입 경로"], ["ocr", "사진 인식"], ["subs", "결산"], ["share", "공유"], ["follow", "팔로우"], ["quizzes", "인기 퀴즈"], ["reports", "신고"], ["game", "게임"], ["return", "재방문"], ["device", "기기"]];

function Nav() {
  const [on, setOn] = useState("summary");
  const bar = useRef(null);
  useEffect(() => {
    // 화면 위쪽(메뉴 아래)을 지난 마지막 칸 = 지금 보고 있는 칸
    const spy = () => {
      let cur = NAV[0][0];
      for (const [id] of NAV) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) cur = id;
      }
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) cur = NAV.at(-1)[0];
      setOn(cur);
    };
    window.addEventListener("scroll", spy, { passive: true });
    return () => window.removeEventListener("scroll", spy);
  }, []);
  useEffect(() => {
    // 메뉴 줄만 옆으로 밀어 지금 칸을 가운데로 (페이지 자체는 안 움직이게 scrollIntoView 는 안 씀)
    const b = bar.current;
    const a = b?.querySelector(".on");
    if (b && a) b.scrollTo({ left: a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2, behavior: "smooth" });
  }, [on]);
  return (
    <nav className="st-nav" ref={bar}>
      {NAV.map(([id, label]) => (
        <a key={id} href={`#${id}`} className={on === id ? "on" : ""} onClick={(e) => (e.preventDefault(), document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }))}>{label}</a>
      ))}
    </nav>
  );
}

function Tile({ label, value, note }) {
  return (
    <div className="st-tile">
      <p className="label">{label}</p>
      <p className="st-num">{value}</p>
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

function Section({ id, title, hint, children }) {
  return (
    <section id={id} className="card stack st-sec">
      <h2>{title}</h2>
      {hint && <p className="muted small">{hint}</p>}
      {children}
    </section>
  );
}

// 날짜별 막대 (한 줄에 하나의 값). 막대를 누르면 그날 숫자
function Daily({ rows, field, label }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...rows.map((r) => r[field]));
  const total = rows.reduce((s, r) => s + r[field], 0);
  const day = (r) => r.date.slice(5).replace("-", "/");
  const picked = sel != null ? rows[sel] : null;
  return (
    <div className="st-daily">
      <p className="small"><b>{label}</b> <span className="muted">{picked ? `${day(picked)} · ${fmt(picked[field])}` : `합계 ${fmt(total)}`}</span></p>
      <div className="st-cols" role="img" aria-label={`${label} 날짜별`}>
        {rows.map((r, i) => (
          <button key={r.date} type="button" className={`st-col ${sel === i ? "on" : ""}`} title={`${day(r)} ${label} ${fmt(r[field])}`} onClick={() => setSel(sel === i ? null : i)} onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)}>
            <span style={{ height: `${(100 * r[field]) / max}%` }} />
          </button>
        ))}
      </div>
      <div className="st-axis muted"><span>{rows[0] && day(rows[0])}</span><span>최고 {fmt(max)}</span><span>{rows.at(-1) && day(rows.at(-1))}</span></div>
    </div>
  );
}

function Funnel({ steps }) {
  const max = Math.max(1, steps[0]?.count || 0);
  // 비율: 바로 앞의 본 단계(회색 옆길 제외) 대비
  const rates = steps.map((s, i) => {
    if (i === 0) return null;
    const before = steps.slice(0, i).filter((x) => !x.side).at(-1);
    return before ? pct(s.count, before.count) : null;
  });
  return (
    <div className="st-bars">
      {steps.map((s, i) => (
        <div key={s.name} className={`st-bar ${s.side ? "side" : ""}`}>
          <div className="st-bar-top"><span>{s.name}</span><b>{fmt(s.count)}{rates[i] != null && <span className="muted"> · {rates[i]}%</span>}</b></div>
          <div className="st-track"><span style={{ width: `${(100 * s.count) / max}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

function Bars({ rows, title }) {
  if (!rows?.length) return <p className="muted small">아직 기록이 없어요</p>;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="st-bars">
      {title && <p className="small"><b>{title}</b></p>}
      {rows.map((r) => (
        <div key={r.name} className="st-bar">
          <div className="st-bar-top"><span>{r.name}</span><b>{fmt(r.count)}</b></div>
          <div className="st-track"><span style={{ width: `${(100 * r.count) / max}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

function Table({ head, rows, empty }) {
  if (!rows.length) return <p className="muted small">{empty || "아직 기록이 없어요"}</p>;
  return (
    <table className="st-table">
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}
