// 1위를 가린 단서 카드. reveal 에 정답 이름을 주면 ??? 자리에 보여줌
import { fmt } from "@/lib/client";

const PLATFORM_TAG = { Spotify: "green", "Apple Music": "red", Melon: "green" };

export default function QuizCard({ quiz, reveal }) {
  const c = quiz.clues;
  const who = quiz.nickname ? `@${quiz.nickname} 님이` : "이 리스너가";
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row">
        <span className={`tag ${PLATFORM_TAG[c.platform] || ""}`}>{c.platform}</span>
      </div>
      <p className="q-title">{who} 2026년에 <em>가장 많이</em> 들은 아티스트는?</p>

      {c.image ? (
        // 원본 결산 사진 (1위는 서버에서 이미 가려서 저장됨)
        <img className="quiz-img" src={c.image.url} width={c.image.width} height={c.image.height} alt="1위를 가린 결산 화면" />
      ) : (
        <TextClues c={c} reveal={reveal} />
      )}
    </div>
  );
}

function TextClues({ c, reveal }) {
  return (
    <>
      <div className="card paper">
        <Title n="A" t="최애 아티스트" />
        <div className="clue-list">
          <div className={`clue answer${reveal ? " revealed" : ""}`}>
            <span className="n">1</span>
            <span className="name">{reveal || "? ? ?"}</span>
          </div>
          {c.artists.map((a) => (
            <div className="clue" key={a.rank}>
              <span className="n">{a.rank}</span>
              <span className="name">{a.name}</span>
              {a.temperature != null && <span className="deg">{a.temperature}°</span>}
            </div>
          ))}
        </div>
      </div>

      {c.songs.length > 0 && <ItemList n="B" title="최애 곡" items={c.songs} reveal={reveal} />}

      {(c.minutes != null || c.genre) && (
        <div className="stats">
          {c.minutes != null && (
            <div className="stat big"><span className="muted small">총 청취 시간</span><b>{fmt(c.minutes)}<small style={{ fontSize: 14 }}> 분</small></b></div>
          )}
          {c.genre && (
            <div className="stat"><span className="muted small">최애 장르</span><b>{c.genre}</b></div>
          )}
        </div>
      )}
    </>
  );
}

function Title({ n, t }) {
  return (
    <div className="section-title">
      <span className="n">{n}.</span>
      <b>{t}</b>
    </div>
  );
}

function ItemList({ n, title, items, reveal }) {
  return (
    <div className="card paper">
      <Title n={n} t={title} />
      <div className="clue-list">
        {items.map((s) => (
          <div className="clue" key={s.rank}>
            <span className="n">{s.rank}</span>
            {s.masked ? (
              <span className="name masked">? ? ? <span className="sub" style={{ letterSpacing: 0 }}>· 제목에 1위 아티스트가 있어 가렸어요</span></span>
            ) : (
              <span className="name">
                {s.title}
                {s.artist_masked ? <span className="sub"> · {reveal || "? ? ?"}</span> : s.artist && <span className="sub"> · {s.artist}</span>}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
