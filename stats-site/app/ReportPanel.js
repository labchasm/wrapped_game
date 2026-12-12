"use client";
// 신고된 문제 하나를 열어 보고 고치는 칸. 서버 쪽은 app/api/reports · lib/admin.js
// 한 일은 전부 기록되고, "고친 기록"에서 하나씩 되돌릴 수 있음
import { useCallback, useEffect, useRef, useState } from "react";

const GAME_URL = process.env.NEXT_PUBLIC_GAME_URL || "https://www.wrapped-game.com";
const when = (iso) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const imgSrc = (url) => (url?.startsWith("/") ? GAME_URL + url : url);
const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, "");

async function call(k, method, query, body) {
  const res = await fetch(`/api/reports${query}`, {
    method,
    headers: { "x-stats-key": encodeURIComponent(k), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  return { ok: res.ok, data };
}

export default function ReportPanel({ k, id, canEdit, onClose, onChanged }) {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const r = await call(k, "GET", `?quiz=${id}`);
    if (r.ok) setD(r.data);
    else setErr(r.data.error || "불러오지 못했어요.");
  }, [k, id]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function act(action, extra = {}, done = "") {
    setBusy(action);
    setErr("");
    setMsg("");
    const r = await call(k, "POST", "", { quizId: id, action, ...extra });
    setBusy("");
    if (!r.ok) return setErr(r.data.error || "저장하지 못했어요."), false;
    setD(r.data);
    setMsg(done || "저장했어요. 게임에는 30초 안에 반영돼요.");
    onChanged?.();
    return true;
  }

  if (!d) return <div className="st-panel">{err ? <p className="error">{err}</p> : <p className="muted small">불러오는 중…</p>}</div>;
  const c = d.quiz.clues || {};
  const photo = !!c.image;
  const off = c.image_off;

  return (
    <div className="st-panel stack" id="report-panel">
      <div className="st-panel-head">
        <h3>{d.quiz.nickname || "(닉네임 없음)"} · {d.quiz.platform}</h3>
        <button className="link small" onClick={onClose}>닫기</button>
      </div>
      <p className="small">
        정답(1위) <b className="st-answer">{d.answer}</b>
        <span className="muted"> · 보기 {d.options.join(" / ")}</span>
      </p>
      <p className="small">
        지금: <b>{!photo ? "글자 문제" : !off ? "사진으로 출제" : off === "admin" ? "글자형 (운영자가 바꿈)" : off === "reports" ? "글자형 (신고로 자동)" : "글자형 (주인이 바꿈)"}</b>
        {" · "}
        <b>{d.quiz.playable ? "일반 게임에 나옴" : c.admin_unlisted ? "일반 게임에서 뺌 (운영자)" : "일반 게임에 안 나옴 (동의 안 함·중복 등)"}</b>
        {" · "}
        <a className="st-report-link" href={`${GAME_URL}/q/${id}`} target="_blank" rel="noreferrer">게임에서 보기 ↗</a>
      </p>

      <Fold title={`신고 ${d.reports.length}건`} open>
        <ul className="st-reports">
          {d.reports.map((r, i) => (
            <li key={i}>
              <span className="muted">{when(r.at)}</span> <b>{r.reason}</b>
              {r.fresh && <span className="st-tag">새 신고</span>}
              {!r.counted && <span className="st-tag dim">자동 전환 셈 제외</span>}
              {r.detail && <p className="st-detail">“{r.detail}”</p>}
            </li>
          ))}
        </ul>
      </Fold>

      {!canEdit && <p className="muted small">이 비밀번호로는 볼 수만 있어요.</p>}
      {err && <p className="error small">{err}</p>}
      {msg && <p className="small st-ok">{msg}</p>}

      {canEdit && (
        <>
          {photo && (
            <Fold title="사진 문제" open>
              <Remask image={c.image} answer={d.answer} busy={busy === "remask"} onSave={(rects) => act("remask", { rects }, "새로 가린 사진으로 바꿨어요. 원래 사진은 남겨 둬서 되돌릴 수 있어요.")} />
              <div className="st-actions">
                {!off && <button className="btn ghost small" disabled={!!busy} onClick={() => act("to_text")}>사진 대신 글자형으로 내기</button>}
                {(off === "admin" || off === "reports") && (
                  <button className="btn ghost small" disabled={!!busy} onClick={() => act("to_photo", {}, "사진으로 되돌렸어요. 신고 수는 0부터 다시 세요.")}>사진으로 되돌리기 (신고 수 0부터)</button>
                )}
                {off === "owner" && <p className="muted small">주인이 직접 글자형으로 바꾼 문제라 사진으로 되돌리지 않아요.</p>}
              </div>
            </Fold>
          )}

          <Fold title="단서 글자 고치기">
            <EditText clues={c} answer={d.answer} busy={busy === "edit_text"} onSave={(edits) => act("edit_text", { edits })} />
          </Fold>

          <div className="st-actions">
            {d.quiz.playable && <button className="btn ghost small" disabled={!!busy} onClick={() => act("unlist", {}, "일반 게임에서 뺐어요. 친구 링크로는 계속 풀 수 있어요.")}>일반 게임에서 빼기</button>}
            {c.admin_unlisted && <button className="btn ghost small" disabled={!!busy} onClick={() => act("relist")}>일반 게임에 다시 넣기</button>}
          </div>
          <Resolve busy={busy === "resolve"} onSave={(note) => act("resolve", { note }, "처리 완료로 표시했어요.")} />
        </>
      )}

      <Fold title={`고친 기록 ${d.actions.length}건`} open={d.actions.length > 0}>
        {!d.actions.length ? (
          <p className="muted small">아직 고친 적 없어요.</p>
        ) : (
          <ul className="st-reports">
            {d.actions.map((a) => (
              <li key={a.id} className={a.undone ? "undone" : ""}>
                <span className="muted">{when(a.at)} · {a.by}</span> <b>{a.label}</b>
                {a.undone && <span className="st-tag dim">되돌림</span>}
                {a.note && <p className="st-detail">{a.note}</p>}
                {canEdit && a.undoable && (
                  <button className="link small" disabled={!!busy} onClick={() => act("undo", { eventId: a.id }, "되돌렸어요.")}>되돌리기</button>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">되돌리기는 가장 나중에 한 것부터 돼요. 그 뒤로 문제가 또 바뀌었으면 막아요.</p>
      </Fold>
    </div>
  );
}

function Fold({ title, open, children }) {
  return (
    <details className="st-fold" open={open}>
      <summary>{title}</summary>
      <div className="stack">{children}</div>
    </details>
  );
}

// 가린 사진 위에 손가락·마우스로 네모를 그려 더 가리기 (초록 칸으로 덮음)
function Remask({ image, busy, onSave }) {
  const box = useRef(null);
  const [rects, setRects] = useState([]);
  const [draft, setDraft] = useState(null);
  const start = useRef(null);
  const at = (e) => {
    const b = box.current.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
  };
  const rectOf = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = at(e);
    setDraft(rectOf(start.current, start.current));
  };
  const move = (e) => start.current && setDraft(rectOf(start.current, at(e)));
  const up = (e) => {
    if (!start.current) return;
    const r = rectOf(start.current, at(e));
    start.current = null;
    setDraft(null);
    if (r.w > 0.01 && r.h > 0.01) setRects((xs) => [...xs, r]);
  };
  const pct = (r) => ({ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` });
  return (
    <div className="stack">
      <p className="muted small">정답이 보이는 곳을 사진 위에서 끌어 네모로 그린 뒤 저장하면 초록 칸으로 덮어요.</p>
      <div className="st-remask" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => ((start.current = null), setDraft(null))}>
        <img src={imgSrc(image.url)} alt="지금 게임에 나가는 사진" draggable={false} width={image.width} height={image.height} />
        {rects.map((r, i) => <span key={i} className="st-mask" style={pct(r)} />)}
        {draft && <span className="st-mask draft" style={pct(draft)} />}
      </div>
      <div className="st-actions">
        <button className="btn small" disabled={busy || !rects.length} onClick={async () => (await onSave(rects)) && setRects([])}>{busy ? "저장하는 중…" : `그린 ${rects.length}곳 가려서 저장`}</button>
        {rects.length > 0 && <button className="btn ghost small" disabled={busy} onClick={() => setRects((xs) => xs.slice(0, -1))}>마지막 네모 지우기</button>}
      </div>
    </div>
  );
}

// 단서 글자 고치기: 가려지지 않은 칸만. 바꾼 칸만 보냄
const LABEL = { artists: "아티스트", songs: "곡", albums: "앨범" };
function EditText({ clues, answer, busy, onSave }) {
  const fields = [];
  for (const list of ["artists", "songs", "albums"])
    for (const x of clues[list] || []) {
      if (x.masked) continue;
      for (const field of list === "artists" ? ["name"] : ["title", "artist"]) if (x[field] != null && !(field === "artist" && x.artist_masked)) fields.push({ list, rank: x.rank, field, value: x[field] });
    }
  const keyOf = (f) => `${f.list}.${f.rank}.${f.field}`;
  const [vals, setVals] = useState({});
  const changed = fields.filter((f) => vals[keyOf(f)] != null && vals[keyOf(f)].trim() !== f.value);
  const leak = changed.find((f) => answer && norm(vals[keyOf(f)]).includes(norm(answer)));
  if (!fields.length) return <p className="muted small">고칠 수 있는 글자 단서가 없어요.</p>;
  return (
    <div className="stack">
      <p className="muted small">잘못 읽힌 글자만 고쳐 주세요. 가려진 칸(1위)은 여기 안 나와요.</p>
      {fields.map((f) => (
        <label key={keyOf(f)} className="st-edit">
          <span className="muted">{LABEL[f.list]} {f.rank}위 {f.field === "artist" ? "아티스트" : f.list === "artists" ? "" : "제목"}</span>
          <input value={vals[keyOf(f)] ?? f.value} maxLength={120} onChange={(e) => setVals({ ...vals, [keyOf(f)]: e.target.value })} />
        </label>
      ))}
      {leak && <p className="error small">고친 글자에 정답({answer})이 들어 있어요. 이대로 저장하면 정답이 보여요.</p>}
      <button className="btn small" disabled={busy || !changed.length || !!leak} onClick={async () => (await onSave(changed.map((f) => ({ list: f.list, rank: f.rank, field: f.field, value: vals[keyOf(f)] })))) && setVals({})}>
        {busy ? "저장하는 중…" : changed.length ? `${changed.length}칸 고쳐서 저장` : "고친 칸이 없어요"}
      </button>
    </div>
  );
}

function Resolve({ busy, onSave }) {
  const [note, setNote] = useState("");
  return (
    <div className="st-resolve">
      <input className="st-input small" value={note} maxLength={200} placeholder="메모 (선택) 예: 가림 위치 확인함, 이상 없음" onChange={(e) => setNote(e.target.value)} />
      <button className="btn small" disabled={busy} onClick={async () => (await onSave(note)) && setNote("")}>처리 완료</button>
      <p className="muted small">처리 완료하면 목록에서 아래로 내려가고, 그 뒤 새로 온 신고만 &quot;새 신고&quot;로 세요.</p>
    </div>
  );
}
