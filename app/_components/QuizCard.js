"use client";
// 1위를 가린 단서 카드. reveal 에 정답 이름을 주면 ??? 자리에 보여줌
import { useState } from "react";
import { fmt } from "@/lib/client";
import { track } from "@/lib/track";
import { questionProps } from "@/lib/analytics";
import { useT, Rich } from "./Lang";

const PLATFORM_TAG = { Spotify: "green", "Apple Music": "red", Melon: "green", "YouTube Music": "red" };

export default function QuizCard({ quiz, reveal, analyticsMode="preview" }) {
  const c = quiz.clues;
  const { t } = useT();
  const who = quiz.nickname ? t("qc_who_nick", { nick: quiz.nickname }) : t("qc_who_anon");
  const [zoom, setZoom] = useState(false);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row">
        <span className={`tag ${PLATFORM_TAG[c.platform] || ""}`}>{c.platform}</span>
      </div>
      <p className="q-title"><Rich text={t("qc_title", { who })} /></p>

      {c.image ? (
        // 원본 결산 사진 (1위는 서버에서 이미 가려서 저장됨)
        // 사진은 조금 낮게 보여줘서 아래 보기가 첫 화면에 걸쳐 보이게. 눌러서 크게 보기
        <>
          <img className="quiz-img fit" src={c.image.url} width={c.image.width} height={c.image.height} alt={t("qc_img_alt")} onClick={() => {track("image_zoom",questionProps(quiz,analyticsMode));setZoom(true)}} />
          <p className="img-hint">{t("qc_img_hint")}</p>
          {zoom && (
            <div className="zoom" onClick={() => setZoom(false)} role="dialog" aria-label={t("qc_zoom")}>
              <img src={c.image.url} alt={t("qc_zoom")} />
            </div>
          )}
        </>
      ) : (
        <TextClues c={c} reveal={reveal} />
      )}
    </div>
  );
}

function TextClues({ c, reveal }) {
  const { t } = useT();
  return (
    <>
      <div className="card paper">
        <Title n="A" t={t("qc_artists")} />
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
        {c.artists.some((a) => a.temperature != null) && <p className="muted small" style={{ marginTop: 8 }}>{t("qc_temp_note")}</p>}
      </div>

      {c.songs.length > 0 && <ItemList n="B" title={t("qc_songs")} items={c.songs} reveal={reveal} />}

      {(c.minutes != null || c.genre) && (
        <div className="stats">
          {c.minutes != null && (
            <div className="stat big"><span className="muted small">{t("qc_minutes")}</span><b>{fmt(c.minutes)}<small style={{ fontSize: 14 }}> {t("qc_min_unit")}</small></b></div>
          )}
          {c.genre && (
            <div className="stat"><span className="muted small">{t("qc_genre")}</span><b>{c.genre}</b></div>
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
  const { t } = useT();
  return (
    <div className="card paper">
      <Title n={n} t={title} />
      <div className="clue-list">
        {items.map((s) => (
          <div className="clue" key={s.rank}>
            <span className="n">{s.rank}</span>
            {s.masked ? (
              <span className="name masked">? ? ? <span className="sub" style={{ letterSpacing: 0 }}>· {t("qc_masked")}</span></span>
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
