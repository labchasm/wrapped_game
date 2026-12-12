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

const SHAPE = {
  Spotify: { artists: 5, songs: 5, albums: 0, minutes: true, genre: true },
  "Apple Music": { artists: 3, songs: 3, albums: 3, minutes: true, genre: false },
  Melon: { artists: 5, songs: 0, albums: 0, minutes: false, genre: false },
  "YouTube Music": { artists: 5, songs: 0, albums: 0, minutes: false, genre: false },
};

const CHECK_LABEL = { apple: "애플 뮤직에서 확인", none: "찾지 못함", ai: "AI 추정(확인 못 함)" };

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
      setError("필수 동의에 체크해 주세요.");
      agreeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const wrapped = toWrapped();
    if (wrapped.artists.length < 3) {track("quiz_create_result",{...fields,result:"failed",reason:"missing_artists"});return setError("1~3위 아티스트는 꼭 입력해 주세요.");}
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
      router.push("/play");
      return;
    }
    setError(r.data.error || "저장하지 못했어요. 다시 시도해 주세요.");
  }

  return (
    <>
      <Top right="STEP 02 / 03" />
      <main className="page compact-form">
        <Hero className="compact" label="02. CHECK" title={<>Check<br />your data</>} art="docs" />
        <h2>{w.from === "ai" ? "내 연말 결산이 잘 입력됐나요?" : "내 결산을 입력해 주세요"}</h2>
        <p className="muted small">{w.from === "ai" ? "실제 결산과 다른 내용이 있다면 수정해 주세요. 1위 아티스트가 내 퀴즈의 정답이 돼요." : "1위 아티스트가 내 퀴즈의 정답이 돼요."}</p>

        <div className="card stack">
          <div className="field inline">
            <label>플랫폼</label>
            <select className="input" value={w.platform} onChange={(e) => setW(fromDraft({ ...w, platform: e.target.value, from: w.from }))}>
              {Object.keys(SHAPE).map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
        </div>

        <div className="card stack">
          <h3>*최애 아티스트 <span className="req-tag">(필수)</span></h3>
          {w.artists.map((a, i) => (
            <div className="row" key={i}>
              <span className="rank" style={i === 0 ? { color: "var(--accent)" } : undefined}>{i + 1}</span>
              <input className="input" value={a.name} placeholder={i < 3 ? "필수" : "선택"} onChange={(e) => set("artists", i, "name", e.target.value)} />
              {w.platform === "Melon" && (
                <input className="input tiny" inputMode="numeric" value={a.temperature ?? ""} placeholder="°" onChange={(e) => set("artists", i, "temperature", e.target.value.replace(/[^0-9]/g, ""))} />
              )}
            </div>
          ))}
        </div>

        {s.songs > 0 && (
          <div className="card stack">
            <h3>최애 곡 <span className="req-tag">(선택)</span></h3>
            {w.songs.map((x, i) => (
              <div className="row" key={i}>
                <span className="rank">{i + 1}</span>
                <input className="input" value={x.title} placeholder="곡 제목" onChange={(e) => set("songs", i, "title", e.target.value)} />
                <input className="input" value={x.artist ?? ""} placeholder={x.artist_checked === "none" ? "모름" : "아티스트"} onChange={(e) => set("songs", i, "artist", e.target.value)} />
              </div>
            ))}
            {/* 애플 뮤직에서 확인한 곡은 따로 표시하지 않고, 못 찾았거나 추정인 곡만 알려줌 */}
            {w.platform === "Spotify" && w.songs.some((x) => x.title && x.artist_checked && x.artist_checked !== "apple") && (
              <p className="muted small">
                {w.songs.map((x, i) => x.title && x.artist_checked && x.artist_checked !== "apple" ? `${i + 1}. ${CHECK_LABEL[x.artist_checked]}` : null).filter(Boolean).join(" · ")}
              </p>
            )}
            {w.from === "ai" && w.platform === "Spotify" && w.songs.some((x) => x.title && x.artist && x.artist_checked) && <p className="muted small">곡 제목을 바탕으로 아티스트명을 자동으로 입력했어요. 실제 정보와 다르다면 수정해 주세요.</p>}
          </div>
        )}

        {s.albums > 0 && (
          <div className="card stack">
            <h3>최애 앨범 <span className="req-tag">(선택)</span></h3>
            {w.albums.map((x, i) => (
              <div className="row" key={i}>
                <span className="rank">{i + 1}</span>
                <input className="input" value={x.title} placeholder="앨범" onChange={(e) => set("albums", i, "title", e.target.value)} />
                <input className="input" value={x.artist ?? ""} placeholder="아티스트" onChange={(e) => set("albums", i, "artist", e.target.value)} />
              </div>
            ))}
          </div>
        )}

        {(s.minutes || s.genre) && (
          <div className="card row" style={{ gap: 12, alignItems: "flex-start" }}>
            {s.minutes && (
              <div className="field" style={{ flex: 1 }}>
                <label>총 청취 시간(분) <span className="req-tag">(선택)</span></label>
                <input className="input" inputMode="numeric" value={w.minutes} onChange={(e) => setW({ ...w, minutes: e.target.value.replace(/[^0-9]/g, "") })} />
              </div>
            )}
            {s.genre && (
              <div className="field" style={{ flex: 1 }}>
                <label>최애 장르 <span className="req-tag">(선택)</span></label>
                <input className="input" value={w.genre} onChange={(e) => setW({ ...w, genre: e.target.value })} />
              </div>
            )}
          </div>
        )}

        {photo && (
          <div className="card paper stack" style={{ paddingBottom: 20 }}>
            <div className="section-title"><span className="n">PHOTO.</span><b>다른 사람에게 보이는 내 문제</b></div>
            {usePhoto && <div className="preview-img"><MaskedPreview dataUrl={photo.dataUrl} plan={photo.plan} /></div>}
            <div className="tabs two">
              <button className={usePhoto ? "on" : ""} onClick={() => setUsePhoto(true)}>사진으로 내기</button>
              <button className={!usePhoto ? "on" : ""} onClick={() => setUsePhoto(false)}>글자로 내기</button>
            </div>
            <p className="muted small" style={{ color: "var(--paper-muted)" }}>
              {usePhoto
                ? "1위 아티스트의 이름은 초록색으로, 사진은 검은색으로 가려져 있어요. 정답이 노출된다면 '글자로 내기'를 선택해 주세요."
                : "결산 사진 대신 아티스트명과 곡 제목으로 문제를 내요."}
            </p>
          </div>
        )}

        <div className="card stack">
          <div className="field">
            <label>닉네임 또는 인스타 ID (선택)</label>
            <input className="input" value={nickname} maxLength={30} placeholder="예: labchasm" onChange={(e) => setNickname(e.target.value)} />
            <p className="muted small">퀴즈에 ‘@닉네임 님의 1위는?’으로 표시돼요. 미입력 시 익명으로 출제돼요.</p>
          </div>
          <label className="check">
            <input type="checkbox" checked={follower} onChange={(e) => setFollower(e.target.checked)} />
            <span>랩캐즘 팔로워입니다! <span className="muted small">랩캐즘 팔로워 연말 결산 콘텐츠를 만들 예정이에요.</span></span>
          </label>
        </div>

        <div className="card stack">
          <label className={`check${needAgree && !agree.required ? " need" : ""}`} ref={agreeRef}>
            <input type="checkbox" checked={agree.required} onChange={(e) => { setAgree({ ...agree, required: e.target.checked }); if (e.target.checked) setError(""); }} />
            <span><b>(필수)</b> 입력한 청취 정보를 저장하고 내 퀴즈를 만드는 데 동의해요.</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={agree.game} onChange={(e) => setAgree({ ...agree, game: e.target.checked })} />
            <span>(선택) 내 결산(1위를 가린 사진 포함)을 다른 참여자의 게임 문제로 내는 데 동의해요.</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={agree.content} onChange={(e) => setAgree({ ...agree, content: e.target.checked })} />
            <span>(선택) 랩캐즘 연말 콘텐츠의 익명 통계로 쓰는 데 동의해요.</span>
          </label>
          <p className="muted small">계정 정보는 받지 않아요. 원본 사진은 저장하지 않고 1위를 가린 사진만 저장해요. 내 퀴즈 화면에서 언제든 삭제할 수 있어요.</p>
        </div>

        {error && <p className="error">{error}</p>}
        <p className="center small" style={{ color: "var(--accent)", fontWeight: 700 }}>다른 리스너의 퀴즈 5문제를 풀면 내 퀴즈를 공유할 수 있어요!</p>
        <button className="btn" disabled={busy} onClick={submit}>
          {busy ? "퀴즈 만드는 중…" : "내 퀴즈 만들고 게임 시작"}
        </button>
      </main>
    </>
  );
}
