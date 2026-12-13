"use client";
// 랩캐즘 팀 성과 대시보드. 비밀번호(STATS_KEY)는 이 브라우저에만 저장
import { useCallback, useEffect, useRef, useState } from "react";
import "./stats.css";
import ReportPanel from "./ReportPanel";

const KEY = "wg_stats_key";
const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("ko-KR"));


function Top() {
  return (
    <div className="top">
      <span className="brand"><span className="logo-box"><img src="/logo.svg" alt="" width={20} height={20} /></span>LAB CHASM</span>
      <span>GUESS MY NO.1. STATS</span>
    </div>
  );
}

async function load(key, period) {
  const query = new URLSearchParams(period);
  const res = await fetch(`/api/stats?${query}`, { headers: { "x-stats-key": encodeURIComponent(key) }, cache: "no-store" });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  return { ok: res.ok, status: res.status, data };
}

export default function Dashboard() {
  const [key, setKey] = useState("");
  const [input, setInput] = useState("");
  const [period, setPeriod] = useState({range:"all"});
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  const sequence=useRef(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (k, d) => {
    const token=++sequence.current;
    setLoading(true);
    let r;
    try { r=await load(k,d); } catch { if(token===sequence.current){setLoading(false);setError("연결에 실패했어요. 다시 시도해 주세요.");} return; }
    if(token!==sequence.current)return;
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
      refresh(saved, {range:"all"});
    }, 0);
  }, [refresh]);

  const login = (e) => {
    e.preventDefault();
    if (!input) return;
    localStorage.setItem(KEY, input);
    setKey(input);
    refresh(input, period);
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
            {[["all","전체"],["1","오늘"],["7","7일"],["14","14일"],["30","30일"],["custom","직접 선택"]].map(([range,label]) => (
              <button key={range} className={period.range===range?"on":""} onClick={()=>{const next={range};setPeriod(next);if(range!=="custom")refresh(key,next)}}>{label}</button>
            ))}
            <button onClick={()=>refresh(key,period.range==="custom"?{...period,from,to}:period)} disabled={loading || (period.range==="custom"&&(!from||!to||from>to))}>{loading?"…":"새로고침"}</button>
          </div>
        </div>
        {period.range==="custom"&&<form className="st-date" onSubmit={e=>{e.preventDefault();const next={range:"custom",from,to};if(!from||!to||from>to||Date.parse(to)-Date.parse(from)>366*86400000||to>new Date(Date.now()+9*3600000).toISOString().slice(0,10)){setError("오늘까지, 최대 367일의 올바른 기간을 선택해 주세요.");return}setPeriod(next);refresh(key,next)}}>
          <label>시작일<input type="date" required value={from} onChange={e=>setFrom(e.target.value)}/></label>
          <label>종료일<input type="date" required value={to} onChange={e=>setTo(e.target.value)}/></label>
          <button type="submit" disabled={loading}>적용</button>
        </form>}
        {error && <p className="error">{error}</p>}
        {!data ? <p className="muted">불러오는 중…</p> : <Body d={data} k={key} onChanged={() => refresh(key, period.range === "custom" ? { ...period, from, to } : period)} />}
        <button className="btn ghost small" onClick={() => (localStorage.removeItem(KEY), setKey(""), setData(null))}>로그아웃</button>
      </main>
    </>
  );
}

function Body({d,k,onChanged}){
 const o=d.overview, a=o.scoped, s=o.summary, p=o.part, supply=o.supply;
 const [metric,setMetric]=useState("visitors");
 const [entry,setEntry]=useState("home");
 const [openReport,setOpenReport]=useState(null);
 const show=n=>n==null?"-":fmt(n), percent=n=>n==null?"-":n+"%";
 const rows=[["친구 퀴즈만",p.friendOnly],["맛보기만",p.tasteOnly],["친구 + 맛보기",p.both],["일반 게임까지",p.general],["과거 유형 구분 불가",p.unknown]];
 const dailyLabels={visitors:"방문자",makers:"퀴즈 생성자",answers:"풀이 횟수",shares:"공유 행동 이용자"};
 const resultLabel={kakao:"SDK 호출",shared:"기기 공유 처리",copied:"복사",opened:"작성창 열기 요청",downloaded:"저장 요청",cancelled:"취소",failed:"실패",unknown:"미확인"};
 const modeLabel={first:"첫 게임",extra:"추가 게임",share:"친구 퀴즈",taste:"맛보기",photo:"사진형",text:"글자형",preview:"미리보기",unknown:"미확인"};
 const compare=rows=>rows.map(r=>[modeLabel[r.name]||r.name,show(r.shown),show(r.answered),percent(r.response),percent(r.rate),r.median==null?"-":r.median+"초"]);
 return <>
   <p className="muted small">{o.period.start||"전체 기록"} ~ {o.period.end} · 한국 시간 · 내부 멤버 및 테스트 제외 · {new Date(d.updatedAt).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})} 기준. 운영 현황은 현재 상태.</p>
   <Nav/>
   <section id="summary" className="st-sec stack">
     <h2>핵심 성과</h2>
     <div className="st-tiles">
       <Tile label="방문자" value={show(s.visitors)} note={"신규 "+fmt(s.newVisitors)+" · 재방문 "+fmt(s.returnVisitors)+" (브라우저)"}/>
       <Tile label="퀴즈 풀이 참여자" value={show(s.participants)} note={"한 문제 이상 풀이한 플레이어"}/>
       <Tile label="퀴즈 생성자" value={show(s.makers)} note={"연결된 방문자 기준 생성률 "+percent(s.madeRate)}/>
       <Tile label="전체 퀴즈 풀이" value={show(s.answers)} note={"참여자당 평균 "+show(s.avg)+"문제"}/>
       <Tile label="첫 게임 완료자" value={show(s.firstDone)} note={"기간 내 시작 코호트 완료율 "+percent(s.firstRate)}/>
       <Tile label="공유 행동 이용자" value={show(s.sharers)} note={"기간 내 생성자 중 공유 "+percent(s.shareRate)}/>
     </div>
     <div className="card stack">
       <h3>퀴즈 풀이 참여 유형</h3>
       <Bars rows={rows.map(([name,count])=>({name,count}))}/>
       <p className="muted small">선택 기간에 답변을 저장한 플레이어 기준, 중복 없음. 일반 게임을 한 번이라도 풀면 일반 게임까지에 포함. 기존 친구·맛보기 구분이 불가능한 기록은 따로 표시.</p>
     </div>
   </section>
   <Section id="reports" title="신고 및 운영 현황" hint="현재 상태 · 기간 필터와 무관">
     <div className="st-tiles"><Tile label="일반 게임 출제 가능 (이용자)" value={fmt(supply.playable)} note={"전체 이용자 퀴즈 "+fmt(supply.total)+"개"}/><Tile label="신고된 문제" value={fmt(d.reported.length)} note={"신고로 글자형 전환된 이용자 퀴즈 "+fmt(supply.autoText)+"개"}/></div>
     <Table head={["퀴즈","신고","이유","현재 상태"]} rows={d.reported.map(r=>[<button key="a" className={"link st-report-link"+(openReport===r.id?" on":"")} onClick={()=>setOpenReport(openReport===r.id?null:r.id)}>{r.nickname} · {r.platform}</button>,<>{fmt(r.count)+"명"}{r.fresh>0&&r.fresh<r.count?<span className="st-tag">새 {fmt(r.fresh)}</span>:r.fresh===0?<span className="st-tag dim">처리됨</span>:null}</>,r.reasons,r.state])} empty="신고된 문제가 없어요"/>
     {openReport&&<ReportPanel key={openReport} k={k} id={openReport} canEdit={d.me?.canEdit} onClose={()=>setOpenReport(null)} onChanged={onChanged}/>}
     <p className="muted small">같은 사람 신고는 1명으로 셈. 이름을 누르면 신고 내용을 보고 고칠 수 있어요. 고친 건 전부 기록되고 되돌릴 수 있어요. 사진 문제는 &quot;정답이 보여요&quot; 3명이면 자동으로 글자형이 돼요.</p>
     <p className="small">선택 기간 문제 처리 오류 {fmt(a.quality.errors.reduce((n,r)=>n+r.count,0))}건</p>
   </Section>
   <Section id="daily" title="일별 성과 추이" hint="일별 고유 방문·생성·공유 이용자 수 또는 전체 풀이 횟수">
     <div className="st-switch">{Object.entries(dailyLabels).map(([k,label])=><button key={k} className={metric===k?"on":""} onClick={()=>setMetric(k)}>{label}</button>)}</div>
     <Daily key={metric+o.period.start+o.period.end} rows={o.daily} field={metric} label={dailyLabels[metric]}/>
     <p className="muted small">일별 고유 이용자 합계는 기간 전체 고유 이용자 수와 다를 수 있어요.</p>
   </Section>
   <Section id="source" title="유입 및 공유 성과" hint="기간 내 최초 방문 브라우저의 유입 경로와 기간 내 전환. 플레이어와 연결된 기록만 전환에 포함.">
     <Table head={["유입 경로","신규 방문","퀴즈 풀이","퀴즈 생성"]} rows={o.source.map(r=>[r.name,fmt(r.count),fmt(r.played)+" ("+pctText(r.played,r.count)+")",fmt(r.made)+" ("+pctText(r.made,r.count)+")"])}/>
     <h3>SNS별 공유 성과</h3>
     <Table head={["채널","공유 행동","신규 유입","퀴즈 생성"]} rows={a.shareRows.map(r=>[r.name,fmt(r.attempts),fmt(r.visitors),fmt(r.made)])}/>
     <p className="muted small">공유 행동은 발송·게시 완료와 다르며, 공유와 신규 유입은 채널 단위 비교입니다.</p>
     <Fold title="공유 처리 결과 · 캠페인">
       <Table head={["채널","이용자","처리 결과(횟수)"]} rows={a.shareRows.map(r=>[r.name,fmt(r.people),r.detail.map(x=>(resultLabel[x.name]||x.name)+" "+fmt(x.count)).join(" · ")||"-"])}/>
       <Table head={["유입 분류","신규 방문","퀴즈 생성"]} rows={a.sourceGroups.map(r=>[r.name,fmt(r.count),fmt(r.made)])}/>
       <Table head={["캠페인","신규 방문","퀴즈 생성"]} rows={a.campaigns.map(r=>[r.name,fmt(r.count),fmt(r.made)])} empty="캠페인 태그 기록 없음"/>
       <p className="muted small">기간 내 결과 미관측 공유 시도 {fmt(o.quality.sharePending)}건</p>
       {a.storyDelivery&&<><h3>스토리 이미지 저장 및 공유</h3><p className="small">다운로드 요청 {fmt(a.storyDelivery.requests)}건 · 서버 응답 {fmt(a.storyDelivery.responses)}건 · 서버 오류 {fmt(a.storyDelivery.errors)}건</p><p className="muted small">실제 사진첩 저장 여부는 확인할 수 없어요. 신규 수집 이후만 표시.</p><Bars rows={a.storyDelivery.devices} title="저장 요청 접속 환경"/><Table head={["공유 결과","횟수"]} rows={a.storyDelivery.shareResults.map(r=>[({unavailable:"미지원",not_ready:"이미지 준비 전",...resultLabel})[r.name]||r.name,fmt(r.count)])}/><Table head={["링크 복사","횟수"]} rows={a.storyDelivery.linkCopies.map(r=>[resultLabel[r.name]||r.name,fmt(r.count)])}/></>}
     </Fold>
   </Section>
   <Section id="funnel" title="이용자 전환 퍼널" hint="v2 이후 최초 방문 브라우저의 순차 행동. 선택 기간 내 도달 기준. 선택 기능은 필수 단계에서 제외.">
     <div className="st-switch"><button className={entry==="home"?"on":""} onClick={()=>setEntry("home")}>홈 유입</button><button className={entry==="friend"?"on":""} onClick={()=>setEntry("friend")}>친구 퀴즈 유입</button></div>
     <Funnel steps={entry==="home"?o.homeFunnel:o.friendFunnel}/>
     <p className="muted small">맛보기 선택 {fmt(a.taste.starts)}명 · 응답 {fmt(a.taste.answered)}명 · 완료 관측 {fmt(a.taste.done)}명. 이벤트 누락으로 실제보다 적게 집계될 수 있어요.</p>
     <Fold title="이전 수집 방식 참고 (전체 기간)"><p className="muted small">순차 퍼널이 아닌 단계별 도달 수. 위 퍼널과 직접 비교할 수 없어요.</p><Funnel steps={d.uploadFunnel}/><Funnel steps={d.linkFunnel}/></Fold>
   </Section>
   <Section id="analysis" title="등록 및 게임 분석" hint="필요한 항목만 펼쳐 보세요.">
     <Fold title="결산 등록 및 AI 인식">
       <Table head={["플랫폼","인식 성공/결과","중앙/P90(초)","수정/확정","1위 수정"]} rows={a.extracts.map(r=>[r.name,fmt(r.ok)+"/"+fmt(r.attempts),r.timed?show(r.median)+" / "+show(r.p90)+" (n="+r.timed+")":"-",r.edits?fmt(r.changed)+"/"+fmt(r.edits):"-",r.edits?pctText(r.topChanged,r.edits):"-"])}/>
       <p className="muted small">수정률은 AI 정확도와 동일하지 않음. 기간 내 결과 미관측 인식 시작 {fmt(o.quality.extractPending)}건.</p>
       <Bars rows={a.editFields} title="수정된 정보"/>
       <Bars rows={a.quality.submit} title="생성 요청 처리 결과"/>
     </Fold>
     <Fold title="게임 참여 및 난이도">
       <div className="st-tiles"><Tile label="일반 게임 참여자" value={fmt(p.general)}/><Tile label="완료 후 추가 문제 응답자" value={fmt(o.extra)}/><Tile label="참여자당 중앙 풀이 수" value={show(s.median)}/><Tile label="풀이 참여율 (연결 방문자)" value={percent(s.playedRate)}/></div>
       <Bars rows={o.buckets} title="풀이 수 분포"/>
       <Table head={["첫 게임 문항","노출","응답","응답률"]} rows={a.positions.map(r=>[r.name,fmt(r.shown),fmt(r.answered),percent(r.rate)])}/>
       {[a.mode,a.format,a.platform].map((r,i)=><Table key={i} head={["구분","노출","응답","응답률","정답률","중앙시간"]} rows={compare(r)}/>)}
       <p className="muted small">신규 이벤트가 연결된 문제의 집계. 기존 중앙시간은 API 응답 포함; 선택시간과 API 시간은 신규 수집 중.</p>
     </Fold>
     <Fold title="맛보기 게임 분석"><p>선택 {fmt(a.taste.starts)}명 · 응답 {fmt(a.taste.answered)}명 · 3문제 완료 관측 {fmt(a.taste.done)}명</p></Fold>
     <Fold title="퀴즈 공급 및 친구 응답">
       <p>현재 등록 {fmt(supply.total)}개 · 일반 출제 가능 {fmt(supply.playable)}개 · 제외 {fmt(supply.excluded)}개</p>
       <Table head={["제외 사유 (중복 가능)","퀴즈"]} rows={[["중복",supply.duplicates],["게임 활용 미동의",supply.nonconsent],["아티스트 검증 미충족",supply.unverified]].map(([name,n])=>[name,fmt(n)])}/>
       <p className="small">현재 이용자 퀴즈 중 선택 기간 친구 응답 확인 {fmt(o.friendResponse.responded)}개 / {fmt(o.friendResponse.total)}개 · 확인된 응답 {fmt(o.friendResponse.answers)}회</p>
       <p className="muted small">구분 가능한 응답만 포함. 과거 친구·맛보기 구분 불가 기록은 제외.</p>
       <p className="small">인기 퀴즈 (전체 기간, 과거 공유·맛보기 합산 답변)</p>
       <Table head={["퀴즈","링크 방문","공유·맛보기 답","퀴즈 생성"]} rows={d.topQuizzes.map(r=>[r.nickname+" · "+r.platform,fmt(r.visitors),fmt(r.answers),fmt(r.made)])}/>
     </Fold>
   </Section>
   <Section id="labchasm" title="랩캐즘 성과">
     <div className="st-tiles">
       <Tile label="팔로우 버튼 클릭자" value={fmt(o.follow.people)} note={"선택 기간 · "+fmt(o.follow.clicks)+"회"}/>
       <Tile label="기존 팔로워 체크" value={fmt(supply.follower)} note={"현재 보존 결산 "+pctText(supply.follower,supply.total)}/>
       <Tile label="콘텐츠 활용 동의" value={fmt(supply.consent)} note={"현재 보존 결산 "+pctText(supply.consent,supply.total)}/>
       <Tile label="중복 제외 동의 결산" value={fmt(supply.valid)} note="현재 보존 결산 기준"/>
     </div>
     <p className="muted small">팔로우 버튼 클릭은 실제 팔로워 증가가 아닙니다. 팔로워 여부는 자기 신고입니다.</p>
     <Fold title="팔로우 노출 및 클릭"><p>버튼 노출 {fmt(o.follow.shown)} 브라우저 · 노출자 중 클릭 {percent(o.follow.rate)}</p><p className="muted small">노출 수집 시작 이후 확인된 기록만 집계.</p></Fold>
   </Section>
   <Section id="other" title="기타 상세 분석">
     <Fold title="재방문 · 기기 · 국가 (전체 기간)"><Bars rows={d.returning.days} title="방문 일수"/><p className="small">2일 이상 재방문 {percent(d.returning.rate)} · 이어보기 링크 방문 {fmt(d.returning.ownerLink)} 브라우저</p><Bars rows={d.devices} title="접속 기기"/><Bars rows={d.countries} title="국가"/></Fold>
     <Fold title="서비스 품질 및 수집 상태"><Bars rows={a.quality.errors} title="문제 오류"/><Bars rows={a.quality.empty} title="문제 소진"/><Bars rows={a.quality.zoom} title="이미지 확대"/><Bars rows={a.quality.formatChanges} title="출제 방식 변경"/><Bars rows={a.quality.restore} title="기록 복원"/><p className="small">유형 미확정 답변 {fmt(o.quality.unknownAnswers)}건 · v2 브라우저 이벤트 {fmt(a.diagnostic.v2Events)}건 · 노출 연결 불가 응답 {fmt(a.diagnostic.unmatchedAnswers)}건</p><p className="muted small">신규 측정 시작 이전 미수집 항목은 실제 0을 의미하지 않아요.</p></Fold>
   </Section>
 </>;
}
function Fold({title,children}){return <details className="st-fold"><summary>{title}</summary><div className="stack">{children}</div></details>}
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
const pctText = (a, b) => (b ? `${pct(a, b)}%` : "-");

// 위쪽에 붙어 있는 칸 이동 메뉴. 지금 보고 있는 칸을 표시 (순서는 화면 순서와 같게)
const NAV = [["summary","요약"],["reports","신고"],["daily","추이"],["source","유입·공유"],["funnel","퍼널"],["analysis","등록·게임"],["labchasm","랩캐즘"],["other","기타"]];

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
    <div className="st-table-wrap"><table className="st-table">
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table></div>
  );
}


