"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Top from "../_components/Top";
import Hero from "../_components/Hero";
import { api } from "@/lib/client";
import { track, analyticsId, visitor } from "@/lib/track";
import { editSummary } from "@/lib/analytics";
import { sameArtist } from "@/lib/names";
import { getImageDraft } from "@/lib/imageDraft";
import MaskedPreview from "../_components/MaskedPreview";
import { useT } from "../_components/Lang";

const SHAPE = {
  Spotify: { artists: 5, songs: 5, albums: 0, minutes: true, genre: true },
  "Apple Music": { artists: 3, songs: 3, albums: 3, minutes: true, genre: false },
  Melon: { artists: 5, songs: 0, albums: 0, minutes: false, genre: false },
  "YouTube Music": { artists: 5, songs: 0, albums: 0, minutes: false, genre: false },
};

// 애플 뮤직에서 확인한 곡은 표시하지 않으므로 none·ai 만 (lib/i18n.js 키)
const CHECK_LABEL = { none: "cf_check_none", ai: "cf_check_ai" };

const pad = (list, n, empty) => Array.from({ length: n }, (_, i) => ({ ...empty, ...(list?.[i] || {}) }));

function fromDraft(d) {
  const platform = SHAPE[d.platform] ? d.platform : "Spotify";
  const s = SHAPE[platform];
  return {
    platform,
    artists: pad(d.artists, s.artists, { name: "", temperature: "" }),
    songs: pad(d.songs, s.songs, { title: "", artist: "", artist_guessed: false, artist_checked: null }),
    albums: pad(d.albums, s.albums, { title: "", artist: "" }),
    minutes: d.minutes ?? "",
    genre: d.genre ?? "",
    from: d.from,
    extracted: d.extracted || null,
  };
}

export default function Confirm() {
  const router = useRouter();
  const { t } = useT();
  const [w, setW] = useState(null);
  const [nickname, setNickname] = useState("");
  const [follower, setFollower] = useState(false);
  const [agree, setAgree] = useState({ required: false, game: true, content: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [image, setImage] = useState(null);
  const [usePhoto, setUsePhoto] = useState(true);
  const [needAgree, setNeedAgree] = useState(false);
  const agreeRef = useRef(null);
  const originalDraft=useRef(null);

  useEffect(() => {
    // sessionStorage 는 브라우저에서만 읽을 수 있어서 마운트 후 불러옴
    Promise.resolve().then(() => {
      const raw = sessionStorage.getItem("wg_draft");
      if (!raw) return router.replace("/upload");
      const d = JSON.parse(raw);
      const initial=fromDraft(d);originalDraft.current=initial;setW(initial);
      const img = d.from === "ai" ? getImageDraft() : null;
      setImage(img?.platform === d.platform ? img : null);
    });
  }, [router]);
  if (!w) return null;
  const s = SHAPE[w.platform];

  const set = (key, i, field, value) =>
    setW((p) => ({ ...p, [key]: p[key].map((x, j) => (j === i ? { ...x, [field]: value, ...(field === "artist" ? { artist_guessed: false, artist_checked: null } : {}) } : x)) }));

  const toWrapped = () => ({
      platform: w.platform,
      artists: w.artists.filter((a) => a.name.trim()),
      songs: w.songs.filter((x) => x.title.trim()),
      albums: w.albums.filter((x) => x.title.trim()),
      minutes: w.minutes === "" ? null : Number(String(w.minutes).replace(/[^0-9]/g, "")),
      genre: w.genre || null,
  });
  // 사진 문제는 인식한 플랫폼·1위 아티스트 그대로일 때만 (1위를 고치면 가릴 위치가 달라짐)
  const top = w.artists[0]?.name?.trim();
  const photo = image?.plan && image.platform === w.platform && top && sameArtist(image.answer, top) ? image : null;

  async function submit() {
    setError("");
    const fields={platform:w.platform,input_mode:w.from,attempt_id:analyticsId()};track("quiz_submit",fields);
    // 필수 동의가 없으면 버튼은 눌리되, 이유를 알려주고 체크할 곳으로 이동
    if (!agree.required) {
      track("quiz_create_result",{...fields,result:"failed",reason:"required_consent"});
      setNeedAgree(true);
      setError(t("cf_err_agree"));
      agreeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const wrapped = toWrapped();
    if (wrapped.artists.length < 3) {track("quiz_create_result",{...fields,result:"failed",reason:"missing_artists"});return setError(t("cf_err_artists"));}
    setBusy(true);
    const r = await api("/api/quiz", {
      method: "POST",
      body: { visitor: visitor(),
        wrapped, nickname, consentRequired: agree.required, consentGame: agree.game, consentContent: agree.content, follower,
        extracted: w.extracted,
        image: photo && usePhoto ? { dataUrl: photo.dataUrl, token: photo.token, plan: photo.plan, answer: photo.answer } : null,
      },
    });
    setBusy(false);
    track("quiz_create_result",{...fields,quiz_id:r.data.quizId,result:r.ok?"ok":r.status===409?"existing":"failed",status:r.status});
    if(r.ok&&w.from==="ai"&&originalDraft.current)track("confirm_edit_summary",{...fields,...editSummary(originalDraft.current,w)});
    if (r.ok || r.status === 409) {
      sessionStorage.removeItem("wg_draft");
      router.push(r.ok ? "/me?new=1" : "/me");
      return;
    }
    setError(r.data.error || t("err_save"));
  }

  return (
    <>
      <Top right="STEP 02 / 03" />
      <main className="page compact-form">
        <Hero className="compact" label="02. CHECK" title={<>Check<br />your data</>} art="docs" />
        <h2>{t(w.from === "ai" ? "cf_title_ai" : "cf_title_manual")}</h2>
        <p className="muted small">{t(w.from === "ai" ? "cf_sub_ai" : "cf_sub_manual")}</p>

        <div className="card stack">
          <div className="field inline">
            <label>{t("cf_platform")}</label>
            <select className="input" value={w.platform} onChange={(e) => setW(fromDraft({ ...w, platform: e.target.value, from: w.from }))}>
              {Object.keys(SHAPE).map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
        </div>

        <div className="card stack">
          <h3>{t("cf_artists")} <span className="req-tag">{t("req")}</span></h3>
          {w.artists.map((a, i) => (
            <div className="row" key={i}>
              <span className="rank" style={i === 0 ? { color: "var(--accent)" } : undefined}>{i + 1}</span>
              <input className="input" value={a.name} placeholder={t(i < 3 ? "ph_req" : "ph_opt")} onChange={(e) => set("artists", i, "name", e.target.value)} />
              {w.platform === "Melon" && (
                <input className="input tiny" inputMode="numeric" value={a.temperature ?? ""} placeholder="°" onChange={(e) => set("artists", i, "temperature", e.target.value.replace(/[^0-9]/g, ""))} />
              )}
            </div>
          ))}
        </div>

        {s.songs > 0 && (
          <div className="card stack">
            <h3>{t("cf_songs")} <span className="req-tag">{t("opt")}</span></h3>
            {w.songs.map((x, i) => (
              <div className="row" key={i}>
                <span className="rank">{i + 1}</span>
                <input className="input" value={x.title} placeholder={t("ph_song")} onChange={(e) => set("songs", i, "title", e.target.value)} />
                <input className="input" value={x.artist ?? ""} placeholder={t(x.artist_checked === "none" ? "ph_unknown" : "ph_artist")} onChange={(e) => set("songs", i, "artist", e.target.value)} />
              </div>
            ))}
            {/* 애플 뮤직에서 확인한 곡은 따로 표시하지 않고, 못 찾았거나 추정인 곡만 알려줌 */}
            {w.platform === "Spotify" && w.songs.some((x) => x.title && x.artist_checked && x.artist_checked !== "apple") && (
              <p className="muted small">
                {w.songs.map((x, i) => x.title && x.artist_checked && x.artist_checked !== "apple" ? `${i + 1}. ${t(CHECK_LABEL[x.artist_checked])}` : null).filter(Boolean).join(" · ")}
              </p>
            )}
            {w.from === "ai" && w.platform === "Spotify" && w.songs.some((x) => x.title && x.artist && x.artist_checked) && <p className="muted small">{t("cf_auto_artist")}</p>}
          </div>
        )}

        {s.albums > 0 && (
          <div className="card stack">
            <h3>{t("cf_albums")} <span className="req-tag">{t("opt")}</span></h3>
            {w.albums.map((x, i) => (
              <div className="row" key={i}>
                <span className="rank">{i + 1}</span>
                <input className="input" value={x.title} placeholder={t("ph_album")} onChange={(e) => set("albums", i, "title", e.target.value)} />
                <input className="input" value={x.artist ?? ""} placeholder={t("ph_artist")} onChange={(e) => set("albums", i, "artist", e.target.value)} />
              </div>
            ))}
          </div>
        )}

        {(s.minutes || s.genre) && (
          <div className="card row" style={{ gap: 12, alignItems: "flex-start" }}>
            {s.minutes && (
              <div className="field" style={{ flex: 1 }}>
                <label>{t("cf_minutes")} <span className="req-tag">{t("opt")}</span></label>
                <input className="input" inputMode="numeric" value={w.minutes} onChange={(e) => setW({ ...w, minutes: e.target.value.replace(/[^0-9]/g, "") })} />
              </div>
            )}
            {s.genre && (
              <div className="field" style={{ flex: 1 }}>
                <label>{t("cf_genre")} <span className="req-tag">{t("opt")}</span></label>
                <input className="input" value={w.genre} onChange={(e) => setW({ ...w, genre: e.target.value })} />
              </div>
            )}
          </div>
        )}

        {photo && (
          <div className="card paper stack" style={{ paddingBottom: 20 }}>
            <div className="section-title"><span className="n">PHOTO.</span><b>{t("cf_photo_title")}</b></div>
            {usePhoto && <div className="preview-img"><MaskedPreview dataUrl={photo.dataUrl} plan={photo.plan} /></div>}
            <div className="tabs two">
              <button className={usePhoto ? "on" : ""} onClick={() => setUsePhoto(true)}>{t("cf_as_photo")}</button>
              <button className={!usePhoto ? "on" : ""} onClick={() => setUsePhoto(false)}>{t("cf_as_text")}</button>
            </div>
            <p className="muted small" style={{ color: "var(--paper-muted)" }}>
              {usePhoto
                ? t("cf_photo_note")
                : t("cf_text_note")}
            </p>
          </div>
        )}

        <div className="card stack">
          <div className="field">
            <label>{t("cf_nick")}</label>
            <input className="input" value={nickname} maxLength={30} placeholder={t("cf_nick_ph")} onChange={(e) => setNickname(e.target.value)} />
            <p className="muted small">{t("cf_nick_note")}</p>
          </div>
          <label className="check">
            <input type="checkbox" checked={follower} onChange={(e) => setFollower(e.target.checked)} />
            <span>{t("cf_follower")} <span className="muted small">{t("cf_follower_note")}</span></span>
          </label>
        </div>

        <div className="card stack">
          <label className={`check${needAgree && !agree.required ? " need" : ""}`} ref={agreeRef}>
            <input type="checkbox" checked={agree.required} onChange={(e) => { setAgree({ ...agree, required: e.target.checked }); if (e.target.checked) setError(""); }} />
            <span><b>{t("req")}</b> {t("cf_agree_req")}</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={agree.game} onChange={(e) => setAgree({ ...agree, game: e.target.checked })} />
            <span>{t("cf_agree_game")}</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={agree.content} onChange={(e) => setAgree({ ...agree, content: e.target.checked })} />
            <span>{t("cf_agree_content")}</span>
          </label>
          <p className="muted small">{t("cf_privacy")}</p>
        </div>

        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy} onClick={submit}>
          {busy ? t("cf_making") : t("make_quiz")}
        </button>
      </main>
    </>
  );
}
