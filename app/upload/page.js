"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import { analyticsId, track } from "@/lib/track";
import { api } from "@/lib/client";
import { blobToDataUrl, setImageDraft } from "@/lib/imageDraft";
import { useT } from "../_components/Lang";

// 업로드 안내용 예시: 멤버 결산 캡처에서 이름·숫자·사진을 블러 처리하고 필요한 영역을 초록 박스로 표시한 이미지
// (원본을 그대로 쓰면 멤버 퀴즈 정답이 보이므로 블러 필수). 문구는 lib/i18n.js 키
const GUIDE = {
  Spotify: {
    where: "up_where_spotify",
    img: "/examples/spotify.jpg",
    need: ["need_artists5", "need_songs5", "need_minutes", "need_genre"],
  },
  "Apple Music": {
    where: "up_where_apple",
    img: "/examples/apple.jpg",
    need: ["need_ap_artists", "need_ap_songs", "need_ap_albums", "need_minutes"],
  },
  Melon: {
    where: "up_where_melon",
    img: "/examples/melon.jpg",
    need: ["need_artists5", "need_temp"],
  },
  "YouTube Music": {
    where: "up_where_youtube",
    img: "/examples/youtube.jpg",
    need: ["need_yt_artists"],
  },
};

export default function Upload() {
  const router = useRouter();
  const { t } = useT();
  const [platform, setPlatform] = useState("Spotify");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [manualOnly, setManualOnly] = useState(false);
  const [preview, setPreview] = useState("");
  const g = GUIDE[platform];

  // 이미 내 퀴즈가 있는 브라우저면 다시 올릴 필요 없이 첫 화면(내 메뉴)으로
  useEffect(() => {
    api("/api/me").then((r) => { if (r.data.player?.myQuiz) router.replace("/"); else if (r.ok) track("upload_start", { platform: "Spotify" }); });
  }, [router]);

  // 이미지를 고르면 작은 미리보기를 보여줌 (맞는 캡처인지 바로 확인)
  const pickFile = (e) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setError("");
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : "");
    if (f) track("upload_pick", { platform, is_replacement: !!file });
  };

  const goManual = () => {
    track("manual_input", { platform, from: error ? "extract_fail" : "direct" });
    sessionStorage.setItem("wg_draft", JSON.stringify({ platform, from: "manual" }));
    setImageDraft(null);
    router.push("/confirm");
  };

  async function submit() {
    if (!file) return;
    setBusy(true);
    setError("");
    const attempt_id = analyticsId(), started = performance.now();
    track("extract_start", { platform, attempt_id });
    const form = new FormData();
    const img = await shrink(file);
    form.append("image", img);
    const r = await api("/api/extract", { method: "POST", form });
    setBusy(false);
    track(r.ok ? "extract_ok" : "extract_fail", { platform, attempt_id, status: r.status, duration_ms: performance.now()-started, ...(!r.ok ? { reason: r.status===503?"unavailable":r.status===400?"invalid_input":"http_error" } : {}) });
    if (r.ok) {
      sessionStorage.setItem("wg_draft", JSON.stringify({ ...r.data.data, extracted: r.data.extracted, from: "ai" }));
      // 원본 사진 문제용: 서버가 쓸 수 있다고 한 이미지만 들고 감
      setImageDraft(r.data.image ? { ...r.data.image, dataUrl: await blobToDataUrl(img) } : null);
      router.push("/confirm");
      return;
    }
    if (r.data.manual) setManualOnly(true);
    setError(r.data.error || t("err_read_fail"));
  }

  return (
    <>
      <Top right="STEP 01 / 03" />
      {/* 01·02가 폰 한 화면에 다 보이게: 히어로 없이, 예시는 사진 옆에 설명 */}
      <main className="page upload-page">
        <div className="up-step"><span className="n">01</span><h2>{t("up_title")}</h2></div>
        <p className="muted small" style={{ marginTop: -6 }}>{t("up_sub")}</p>
        <div className="tabs four">
          {Object.keys(GUIDE).map((p) => (
            <button key={p} className={p === platform ? "on" : ""} onClick={() => {if(p!==platform)track("platform_select",{platform:p,from:"upload"});setPlatform(p)}}>{p}</button>
          ))}
        </div>
        <div className="card paper up-example">
          {g.img && <img src={g.img} alt={t("up_example_alt", { platform })} />}
          <div>
            <p style={{ fontWeight: 800 }}>{t(g.where)}</p>
            {g.img && <p className="small muted">{t("up_green")}</p>}
            <p className="small muted">{g.need.map((n) => <span key={n}>· {t(n)}<br /></span>)}</p>
            <p className="small muted">{t("up_need3")}</p>
          </div>
        </div>
        <label className={`btn ghost up-pick${file ? " done" : ""}`}>
          {preview ? <><img src={preview} alt="" />{t("up_change")}</> : t("up_pick")}
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pickFile} />
        </label>

        <div className="up-step" style={{ marginTop: 6 }}><span className="n">02</span><h2>{t("up_title2")}</h2></div>
        {error && <p className="error">{error}</p>}
        {!manualOnly && (
          <button className="btn" disabled={!file || busy} onClick={submit}>
            {busy ? t("up_reading") : file ? t("up_submit") : t("up_need_file")}
          </button>
        )}

        <p className="muted small">
          {t("up_privacy")}
        </p>
        <button className={manualOnly ? "btn" : "link"} style={manualOnly ? undefined : { color: "var(--accent)", fontWeight: 800 }} onClick={goManual}>{t("up_manual")}</button>
      </main>
      {busy && <ReadingCover />}
    </>
  );
}

// 결산 읽는 10초 동안 화면 가운데에 보여주는 진행 표시 (문구가 몇 초마다 바뀜)
const READING_STEPS = ["up_read1", "up_read2", "up_read3", "up_read4"];
function ReadingCover() {
  const { t } = useT();
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, READING_STEPS.length - 1)), 3000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="loading-cover" role="status" aria-live="polite">
      <span className="spin" />
      <b>{t(READING_STEPS[i])}…</b>
      <p className="muted small">{t("up_wait")}</p>
    </div>
  );
}

// 배포 서버(Vercel)는 4.5MB 넘는 요청을 받지 않음 → 긴 변 1600px JPEG 로 줄여서 보냄 (글자 인식에는 충분)
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 3_000_000) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
    return blob ? new File([blob], "wrapped.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}
