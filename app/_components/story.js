// 인스타 스토리용 공유 이미지 (1080x1920). 정답은 절대 그리지 않음.
// 디자인: 검정 배경 + 흰 가이드북 블록(로고·에셋·질문) + 단서(글자 목록 또는 1위를 가린 사진) + 보기. 버튼은 그리지 않음(그림은 눌리지 않으니까).
// 아래쪽(약 1600~1880)은 인스타 링크 스티커 붙일 자리로 비워 둠.
import { t } from "../../lib/i18n.js";

const W = 1080, H = 1920, X = 100, CW = W - X * 2;
const C = { black: "#101010", green: "#18D85F", blue: "#1393FD", red: "#FB2E46", pink: "#EA69FF", white: "#ffffff", muted: "#9a9a9a", line: "#333333", paperMuted: "#6b6b6b" };
const PLATFORM = { Spotify: C.green, "Apple Music": C.red, Melon: C.green, "YouTube Music": C.red };
const F = {
  head: (s) => `400 ${s}px "Anton", "Kart Gothic", sans-serif`,
  ko: (w, s) => `${w} ${s}px "Kart Gothic", "Pretendard Variable", "Apple SD Gothic Neo", sans-serif`,
  body: (w, s) => `${w} ${s}px "Pretendard Variable", "Pretendard", "Apple SD Gothic Neo", system-ui, sans-serif`,
};

function loadImg(src, cors = false) {
  return new Promise((res) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous"; // 캔버스에 그린 뒤 저장하려면 필요 (Supabase Storage 는 CORS 허용)
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

// 폭에 맞게 글자 크기를 줄여서 그림
function fitText(g, text, x, y, maxW, font, size, min = 24) {
  let s = size;
  g.font = font(s);
  while (g.measureText(text).width > maxW && s > min) g.font = font(--s);
  if (g.measureText(text).width > maxW) {
    let t = text;
    while (t.length > 1 && g.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    text = t + "…";
  }
  g.fillText(text, x, y);
}

export async function makeStoryImage(quiz, lang = "ko") {
  const c = quiz.clues;
  const who = quiz.nickname ? t(lang, "img_who_nick", { nick: quiz.nickname }) : t(lang, "img_who_anon");
  // 질문 한 줄: *강조* 부분에 초록 칸 (예: 2026년 [1위] 아티스트는?)
  const [q1, q2 = "", q3 = ""] = t(lang, "img_q").split("*");
  const artistsLabel = t(lang, "img_artists");
  const names = [...c.artists.map((a) => a.name), ...quiz.options.map((o) => o.name)].join("");
  const ko = `${who} ${q1}${q2}${q3} ${artistsLabel}`;
  await Promise.all([
    document.fonts.load(F.head(100), "GUESS MY NO.1. LAB CHASM 0123456789?ABCD"),
    document.fonts.load(F.ko(800, 50), ko),
    document.fonts.load(F.ko(700, 50), ko),
    document.fonts.load(F.body(700, 50), names + ko),
    document.fonts.load(F.body(800, 50), names),
  ]).catch(() => {});
  const [logo, art, photo] = await Promise.all([
    loadImg("/brand/wordmark-white.svg"),
    loadImg("/brand/dancers.svg"),
    // 사진 문제면 링크에서 보이는 것과 같은 (1위를 가린) 사진을 스토리에도 넣음. 못 불러오면 글자 목록으로
    c.image?.url ? loadImg(c.image.url, !c.image.url.startsWith("/")) : null,
  ]);

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.textBaseline = "alphabetic";
  g.fillStyle = C.black;
  g.fillRect(0, 0, W, H);

  // 상단 바: 공식 흰색 워드마크 (로드 실패 시 텍스트 대체)
  if (logo) {
    const h = 60;
    g.drawImage(logo, X, 126 - h / 2, h * logo.width / logo.height, h);
  } else {
    g.fillStyle = C.white;
    g.font = F.head(54);
    g.fillText("LAB CHASM", X, 150);
  }
  g.font = F.head(34);
  g.textAlign = "right";
  g.fillStyle = C.green;
  g.fillText("2026 WRAPPED", W - X, 148);
  g.textAlign = "left";

  // 흰 가이드북 블록
  const py = 200, ph = 500;
  g.fillStyle = C.white;
  g.fillRect(X, py, CW, ph);
  if (art) {
    const ah = 270, aw = (art.width / art.height) * ah;
    g.drawImage(art, X + CW - aw - 30, py + 30, aw, ah);
  }
  // 라벨: 플랫폼 태그
  let tx = X + 50;
  const tag = (text, bg, fg) => {
    g.font = F.body(800, 28);
    const w = g.measureText(text).width + 32;
    g.fillStyle = bg;
    g.fillRect(tx, py + 50, w, 50);
    g.fillStyle = fg;
    g.fillText(text, tx + 16, py + 85);
    tx += w + 12;
  };
  tag(c.platform || "2026", PLATFORM[c.platform] || C.black, PLATFORM[c.platform] === C.red ? C.white : C.black);

  g.fillStyle = C.black;
  fitText(g, who, X + 50, py + 368, CW - 100, (s) => F.ko(800, s), 62);
  g.font = F.ko(800, 62);
  let qx = X + 50;
  const qy = py + 450;
  g.fillText(q1, qx, qy);
  qx += g.measureText(q1).width;
  const w2 = g.measureText(q2).width;
  g.fillStyle = C.green;
  g.fillRect(qx - 6, qy - 56, w2 + 12, 72);
  g.fillStyle = C.black;
  g.fillText(q2, qx, qy);
  g.fillText(q3, qx + w2, qy);

  if (photo) drawPhoto(g, photo, quiz.options, py + ph + 50);
  else drawList(g, c, quiz.options, py + ph + 70, artistsLabel);

  // 맨 아래 띠
  g.fillStyle = C.muted;
  g.font = F.head(30);
  g.textAlign = "center";
  g.fillText("GUESS MY NO.1. · LAB CHASM 2026 · GUESS MY NO.1.", W / 2, H - 50);
  g.textAlign = "left";

  return new Promise((r) => cv.toBlob(r, "image/png"));
}

// 글자 문제: 2~5위 목록 + 보기 2x2
function drawList(g, c, options, y0, artistsLabel) {
  // A. 최애 아티스트
  let y = y0;
  g.fillStyle = C.green;
  g.font = F.head(44);
  g.fillText("A.", X, y);
  g.fillStyle = C.white;
  g.font = F.ko(800, 40);
  g.fillText(artistsLabel, X + 52, y);
  y += 28;
  const rows = [{ rank: 1, name: "? ? ?" }, ...c.artists].slice(0, 5);
  const rh = 92;
  rows.forEach((a) => {
    const top = y;
    if (a.rank === 1) {
      g.fillStyle = C.green;
      g.fillRect(X, top, CW, rh);
    } else {
      g.fillStyle = C.line;
      g.fillRect(X, top + rh - 2, CW, 2);
    }
    const ink = a.rank === 1 ? C.black : C.white;
    g.fillStyle = a.rank === 1 ? C.black : C.muted;
    g.font = F.head(50);
    g.fillText(String(a.rank), X + 24, top + 66);
    g.fillStyle = ink;
    if (a.rank === 1) {
      g.font = F.head(56);
      g.fillText("? ? ?", X + 100, top + 68);
    } else {
      fitText(g, a.name, X + 100, top + 63, CW - 230, (s) => F.body(700, s), 46);
    }
    if (a.temperature != null) {
      g.fillStyle = C.green;
      g.font = F.head(48);
      g.textAlign = "right";
      g.fillText(`${a.temperature}°`, X + CW - 24, top + 66);
      g.textAlign = "left";
    }
    y += rh;
  });

  // 보기 2x2
  y += 88;
  g.fillStyle = C.white;
  g.font = F.head(48);
  g.fillText("WHO'S MY NO.1?", X, y);
  y += 24;
  const gap = 18, bw = (CW - gap) / 2, bh = 118;
  options.slice(0, 4).forEach((o, i) => {
    const bx = X + (i % 2) * (bw + gap);
    const by = y + Math.floor(i / 2) * (bh + gap);
    g.strokeStyle = C.white;
    g.lineWidth = 3;
    g.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
    g.fillStyle = C.white;
    g.fillRect(bx, by, 78, bh);
    g.fillStyle = C.black;
    g.font = F.head(54);
    g.textAlign = "center";
    g.fillText("ABCD"[i], bx + 39, by + 79);
    g.textAlign = "left";
    g.fillStyle = C.white;
    fitText(g, o.name, bx + 100, by + 75, bw - 118, (s) => F.body(700, s), 40, 22);
  });
}
// 사진 문제: 왼쪽에 1위를 가린 결산 사진, 오른쪽에 보기 A~D (링크 화면과 같은 순서)
function drawPhoto(g, img, options, top) {
  const boxW = 440, boxH = 800;
  const k = Math.min(boxW / img.width, boxH / img.height);
  const w = img.width * k, h = img.height * k;
  g.drawImage(img, X, top, w, h);
  g.strokeStyle = C.white;
  g.lineWidth = 4;
  g.strokeRect(X + 2, top + 2, w - 4, h - 4);

  const ox = X + w + 36, ow = X + CW - ox;
  let y = top + 52;
  g.fillStyle = C.white;
  g.font = F.head(48);
  fitText(g, "WHO'S MY NO.1?", ox, y, ow, (s) => F.head(s), 48, 28);
  y += 30;
  const bh = 118, gap = 20;
  options.slice(0, 4).forEach((o, i) => {
    const by = y + i * (bh + gap);
    g.strokeStyle = C.white;
    g.lineWidth = 3;
    g.strokeRect(ox + 1.5, by + 1.5, ow - 3, bh - 3);
    g.fillStyle = C.white;
    g.fillRect(ox, by, 78, bh);
    g.fillStyle = C.black;
    g.font = F.head(54);
    g.textAlign = "center";
    g.fillText("ABCD"[i], ox + 39, by + 79);
    g.textAlign = "left";
    g.fillStyle = C.white;
    fitText(g, o.name, ox + 100, by + 75, ow - 118, (s) => F.body(700, s), 40, 22);
  });
}

// 스토리 올리기 한 번에: 퀴즈 링크를 먼저 복사(링크 스티커용) → 이미지 만들기 → 공유창 또는 저장
// 복사는 버튼을 누른 그 순간에 해야 브라우저가 허락해서 맨 앞에서 시작함
export async function postStory(quiz, quizUrl, lang = "ko") {
  const copied = navigator.clipboard?.writeText(quizUrl).then(() => true, () => false) ?? Promise.resolve(false);
  const blob = await makeStoryImage(quiz, lang);
  const result = await shareOrDownload(blob, "guess-my-no1.png", quizUrl);
  return { result, copied: await copied };
}

// 스토리 올린 뒤 보여줄 안내 (링크 스티커를 꼭 붙이게)
export function storyNote({ result, copied }, lang = "ko") {
  if (result === "cancelled") return "";
  const sticker = t(lang, copied ? "st_sticker_copied" : "st_sticker");
  return t(lang, result === "downloaded" ? "st_downloaded" : "st_shared", { sticker });
}

export async function shareOrDownload(blob, filename, url) {
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: url });
      return "shared";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelled";
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "downloaded";
}
