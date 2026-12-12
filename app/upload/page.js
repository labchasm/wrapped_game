"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import { analyticsId, track } from "@/lib/track";
import { api } from "@/lib/client";
import { blobToDataUrl, setImageDraft } from "@/lib/imageDraft";

// 업로드 안내용 예시: 멤버 결산 캡처에서 이름·숫자·사진을 블러 처리하고 필요한 영역을 초록 박스로 표시한 이미지
// (원본을 그대로 쓰면 멤버 퀴즈 정답이 보이므로 블러 필수)
const GUIDE = {
  Spotify: {
    where: "Wrapped 마지막의 요약 카드",
    img: "/examples/spotify.jpg",
    need: ["최애 아티스트 1~5위", "최애 곡 1~5위", "총 청취 시간(분)", "최애 장르"],
  },
  "Apple Music": {
    where: "리플레이 메인 요약 화면",
    img: "/examples/apple.jpg",
    need: ["가장 많이 들은 아티스트 1~3위", "가장 많이 들은 노래 1~3위", "가장 많이 들은 앨범 1~3위", "총 청취 시간(분)"],
  },
  Melon: {
    where: "MY RECORD의 ‘나의 최애 아티스트 TOP5’ 카드",
    img: "/examples/melon.jpg",
    need: ["최애 아티스트 1~5위", "아티스트별 최애 온도(°)"],
  },
  "YouTube Music": {
    where: "리캡의 ‘즐겨 들은 아티스트’ 화면",
    img: null, // TODO: 멤버 캡처를 블러 처리한 /examples/youtube.jpg 넣기
    need: ["즐겨 들은 아티스트 1~5위"],
  },
};

export default function Upload() {
  const router = useRouter();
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
    setError(r.data.error || "인식에 실패했어요. 다시 시도해 주세요.");
  }

  return (
    <>
      <Top right="STEP 01 / 03" />
      {/* 01·02가 폰 한 화면에 다 보이게: 히어로 없이, 예시는 사진 옆에 설명 */}
      <main className="page upload-page">
        <div className="up-step"><span className="n">01</span><h2>연말 결산 이미지 올리기</h2></div>
        <p className="muted small" style={{ marginTop: -6 }}>이용하는 음악 앱의 결산 이미지를 올려주세요!</p>
        <div className="tabs four">
          {Object.keys(GUIDE).map((p) => (
            <button key={p} className={p === platform ? "on" : ""} onClick={() => {if(p!==platform)track("platform_select",{platform:p,from:"upload"});setPlatform(p)}}>{p}</button>
          ))}
        </div>
        <div className="card paper up-example">
          {g.img && <img src={g.img} alt={`${platform} 예시 화면 (내용은 가려짐)`} />}
          <div>
            <p style={{ fontWeight: 800 }}>{g.where}</p>
            {g.img && <p className="small muted">초록 박스 안 정보가 보이면 돼요</p>}
            <p className="small muted">{g.need.map((n) => <span key={n}>· {n}<br /></span>)}</p>
            <p className="small muted">1~3위 아티스트는 꼭 보여야 해요.</p>
          </div>
        </div>
        <label className={`btn ghost up-pick${file ? " done" : ""}`}>
          {preview ? <><img src={preview} alt="" />다른 이미지로 변경하기</> : "이미지 업로드하기"}
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pickFile} />
        </label>

        <div className="up-step" style={{ marginTop: 6 }}><span className="n">02</span><h2>결산 입력하기</h2></div>
        {error && <p className="error">{error}</p>}
        {!manualOnly && (
          <button className="btn" disabled={!file || busy} onClick={submit}>
            {busy ? "결산 정보 읽는 중…" : file ? "결산 입력하기" : "이미지를 먼저 올려주세요."}
          </button>
        )}

        <p className="muted small">
          원본 이미지는 저장하지 않으며, 1위를 가린 이미지만 퀴즈에 사용해요. 결산 정보 인식에는 OpenAI를 이용해요.
        </p>
        <button className={manualOnly ? "btn" : "link"} style={manualOnly ? undefined : { color: "var(--accent)", fontWeight: 800 }} onClick={goManual}>이미지 없이 직접 입력할래요</button>
      </main>
      {busy && <ReadingCover />}
    </>
  );
}

// 결산 읽는 10초 동안 화면 가운데에 보여주는 진행 표시 (문구가 몇 초마다 바뀜)
const READING_STEPS = ["캡처를 읽고 있어요", "아티스트·곡을 찾고 있어요", "1위 아티스트를 가리고 있어요.", "거의 다 됐어요"];
function ReadingCover() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, READING_STEPS.length - 1)), 3000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="loading-cover" role="status" aria-live="polite">
      <span className="spin" />
      <b>{READING_STEPS[i]}…</b>
      <p className="muted small">10초 정도 걸려요. 화면을 닫지 말아주세요.</p>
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
