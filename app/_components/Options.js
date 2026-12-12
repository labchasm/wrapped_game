"use client";
// 4지선다. result 가 오면 정답/오답 표시 + 다른 참여자 선택 비율
const KEYS = ["A", "B", "C", "D"];

export default function Options({ options, onPick, result, picked }) {
  const dist = result?.distribution;
  return (
    <div className="stack">
      {options.map((o, i) => {
        const d = dist?.options.find((x) => x.id === o.id);
        const cls = !result ? (picked === o.id ? "picked" : picked ? "dim" : "") : d?.isCorrect ? "correct" : o.id === result.chosenId ? "wrong" : "dim";
        return (
          <button key={o.id} className={`opt ${cls}`} disabled={!!result || !!picked} onClick={() => onPick(o.id)}>
            {d && <i className="bar" style={{ width: `${d.pct}%` }} />}
            <span className="key">{KEYS[i]}</span>
            <span className="nm">{o.name}</span>
            {d && <span className="small" style={{ fontWeight: 800 }}>{d.pct}%</span>}
            {!result && picked === o.id && <span className="spin" aria-label="채점 중" />}
          </button>
        );
      })}
      {dist && <p className="muted small center">지금까지 {dist.total}명이 참여했어요. 각 보기의 선택 비율을 확인해 보세요.</p>}
    </div>
  );
}
