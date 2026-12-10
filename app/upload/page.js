"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Top from "../_components/Top";
import Hero from "../_components/Hero";
import { track } from "@/lib/track";
import { api } from "@/lib/client";
import { blobToDataUrl, setImageDraft } from "@/lib/imageDraft";

// 업로드 안내용 예시: 멤버 결산 캡처에서 이름·숫자·사진을 블러 처리하고 필요한 영역을 초록 박스로 표시한 이미지
// (원본을 그대로 쓰면 멤버 퀴즈 정답이 보이므로 블러 필수)
const GUIDE = {
  Spotify: {
    where: "Wrapped 마지막의 요약 카드",
    img: "/examples/spotify.jpg",
    need: ["Top Artists 1~5", "Top Songs 1~5", "Minutes Listened", "Top Genre"],
  },
  "Apple Music": {
    where: "리플레이 메인 요약 화면",
    img: "/examples/apple.jpg",
    need: ["가장 많이 들은 아티스트 1~3", "가장 많이 들은 노래 1~3", "가장 많이 들은 앨범 1~3", "총 청취 시간(분)"],
  },
  Melon: {
    where: "MY RECORD의 ‘나의 최애 아티스트 TOP5’ 카드",
    img: "/examples/melon.jpg",
    need: ["최애 아티스트 1~5", "아티스트별 온도(°)"],
  },
};

export default function Upload() {
  const router = useRouter();
  const [platform, setPlatform] = useState("Spotify");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [manualOnly, setManualOnly] = useState(false);
  const g = GUIDE[platform];

  // 이미 내 퀴즈가 있는 브라우저면 다시 올릴 필요 없이 첫 화면(내 메뉴)으로
  useEffect(() => {
    api("/api/me").then((r) => r.data.player?.myQuiz && router.replace("/"));
  }, [router]);

  const goManual = () => {
    track("manual_input", { platform });
    sessionStorage.setItem("wg_draft", JSON.stringify({ platform, from: "manual" }));
    setImageDraft(null);
    router.push("/confirm");
  };

  async function submit() {
    if (!file) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    const img = await shrink(file);
    form.append("image", img);
    const r = await api("/api/extract", { method: "POST", form });
    setBusy(false);
    track(r.ok ? "extract_ok" : "extract_fail", { platform, status: r.status });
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
      <main className="page">
        <Hero label="01. UPLOAD" title={<>Upload<br />your<br />wrapped</>} art="laptop" />
        <h2>어떤 앱으로 들었나요?</h2>
        <div className="tabs">
          {Object.keys(GUIDE).map((p) => (
            <button key={p} className={p === platform ? "on" : ""} onClick={() => setPlatform(p)}>{p}</button>
          ))}
        </div>

        <div className="card paper stack" style={{ paddingBottom: 18 }}>
          <h3>{g.where}을 캡처해서 올려주세요</h3>
          <img className="example-img" src={g.img} alt={`${platform} 예시 화면 (내용은 가려짐)`} />
          <p className="small muted center">초록 박스 안의 정보가 보이면 돼요</p>
          <ul className="muted small" style={{ paddingLeft: 18 }}>
            {g.need.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <p className="muted small">최소 1~3위 아티스트가 보여야 해요.</p>
        </div>

        <label className="btn ghost" style={{ cursor: "pointer" }}>
          {file ? `선택됨: ${file.name}` : "이미지 고르기"}
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { setFile(e.target.files?.[0] || null); setError(""); if (e.target.files?.[0]) track("upload_pick", { platform }); }} />
        </label>

        <p className="muted small">
          올린 이미지는 청취 정보를 읽는 데에만 쓰고 저장하지 않아요. 글자 인식에는 외부 AI(OpenAI)를 사용해요.
        </p>
        {error && <p className="error">{error}</p>}

        <div className="spacer" />
        {!manualOnly && (
          <button className="btn" disabled={!file || busy} onClick={submit}>
            {busy ? "읽는 중… (10초 정도 걸려요)" : "결산 읽기"}
          </button>
        )}
        <button className={manualOnly ? "btn" : "link"} onClick={goManual}>이미지 없이 직접 입력할래요</button>
      </main>
    </>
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
