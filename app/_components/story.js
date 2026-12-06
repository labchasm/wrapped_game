// 인스타 스토리용 공유 이미지 (1080x1920). 정답은 절대 그리지 않음.
// 디자인: 검정 배경 + 흰 가이드북 블록(로고·에셋) + 단서 + 보기 + 초록 버튼.
// 아래쪽(약 1740~1880)은 인스타 링크 스티커 붙일 자리로 비워 둠.
const W = 1080, H = 1920, X = 60, CW = W - X * 2;
const C = { black: "#101010", green: "#18D85F", blue: "#1393FD", red: "#FB2E46", pink: "#EA69FF", white: "#ffffff", muted: "#9a9a9a", line: "#333333", paperMuted: "#6b6b6b" };
const PLATFORM = { Spotify: C.green, "Apple Music": C.red, Melon: C.green };
const F = {
  head: (s) => `400 ${s}px "Anton", "Kart Gothic", sans-serif`,
  ko: (w, s) => `${w} ${s}px "Kart Gothic", "Pretendard Variable", "Apple SD Gothic Neo", sans-serif`,
  body: (w, s) => `${w} ${s}px "Pretendard Variable", "Pretendard", "Apple SD Gothic Neo", system-ui, sans-serif`,
};

function loadImg(src) {
  return new Promise((res) => {
    const img = new Image();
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

export async function makeStoryImage(quiz) {
  const c = quiz.clues;
  const who = quiz.nickname ? `@${quiz.nickname}의` : "이 리스너의";
  const names = [...c.artists.map((a) => a.name), ...quiz.options.map((o) => o.name)].join("");
  const ko = `${who} 2026년 1위 아티스트는? 링크 눌러서 정답 맞히기 최애 아티스트 랩캐즘 멤버`;
  await Promise.all([
    document.fonts.load(F.head(100), "GUESS MY NO.1. LAB CHASM 0123456789?ABCD"),
    document.fonts.load(F.ko(800, 50), ko),
    document.fonts.load(F.ko(700, 50), ko),
    document.fonts.load(F.body(700, 50), names + ko),
    document.fonts.load(F.body(800, 50), names),
  ]).catch(() => {});
  const [logo, art] = await Promise.all([loadImg("/brand/logo.svg"), loadImg("/brand/dancers.svg")]);

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.textBaseline = "alphabetic";
  g.fillStyle = C.black;
  g.fillRect(0, 0, W, H);

  // 상단 바: 로고 박스 + LAB CHASM
  g.fillStyle = C.white;
  g.fillRect(X, 80, 92, 92);
  if (logo) g.drawImage(logo, X + 10, 90, 72, 72);
  g.fillStyle = C.white;
  g.font = F.head(54);
  g.fillText("LAB CHASM", X + 118, 150);
  g.font = F.head(34);
  g.textAlign = "right";
  g.fillStyle = C.green;
  g.fillText("2026 WRAPPED", W - X, 148);
  g.textAlign = "left";

  // 흰 가이드북 블록
  const py = 200, ph = 660;
  g.fillStyle = C.white;
  g.fillRect(X, py, CW, ph);
  if (art) {
    const ah = 300, aw = (art.width / art.height) * ah;
    g.drawImage(art, X + CW - aw - 30, py + 30, aw, ah);
  }
  // 라벨: 플랫폼 태그 + 멤버 태그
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
  tag(c.platform || "2026", PLATFORM[c.platform] || C.black, c.platform === "Apple Music" ? C.white : C.black);
  if (quiz.isMember) tag("랩캐즘 멤버", C.pink, C.black);

  g.fillStyle = C.black;
  g.font = F.head(170);
  g.fillText("GUESS", X + 44, py + 300);
  g.fillText("MY NO.1.", X + 44, py + 462);
  g.fillStyle = C.black;
  fitText(g, who, X + 50, py + 552, CW - 100, (s) => F.ko(800, s), 50);
  g.font = F.ko(800, 50);
  const q1 = "2026년 ", q2 = "1위", q3 = " 아티스트는?";
  let qx = X + 50;
  const qy = py + 618;
  g.fillText(q1, qx, qy);
  qx += g.measureText(q1).width;
  const w2 = g.measureText(q2).width;
  g.fillStyle = C.green;
  g.fillRect(qx - 4, qy - 44, w2 + 8, 56);
  g.fillStyle = C.black;
  g.fillText(q2, qx, qy);
  g.fillText(q3, qx + w2, qy);

  // A. 최애 아티스트
  let y = py + ph + 70;
  g.fillStyle = C.green;
  g.font = F.head(44);
  g.fillText("A.", X, y);
  g.fillStyle = C.white;
  g.font = F.ko(800, 40);
  g.fillText("최애 아티스트", X + 52, y);
  y += 28;
  const rows = [{ rank: 1, name: "? ? ?" }, ...c.artists].slice(0, 5);
  const rh = 70;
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
    g.font = F.head(44);
    g.fillText(String(a.rank), X + 24, top + 52);
    g.fillStyle = ink;
    if (a.rank === 1) {
      g.font = F.head(48);
      g.fillText("? ? ?", X + 96, top + 54);
    } else {
      fitText(g, a.name, X + 96, top + 50, CW - 260, (s) => F.body(700, s), 42);
    }
    if (a.temperature != null) {
      g.fillStyle = C.green;
      g.font = F.head(42);
      g.textAlign = "right";
      g.fillText(`${a.temperature}°`, X + CW - 24, top + 52);
      g.textAlign = "left";
    }
    y += rh;
  });

  // 보기 2x2
  y += 76;
  g.fillStyle = C.white;
  g.font = F.head(44);
  g.fillText("WHO'S MY NO.1?", X, y);
  y += 24;
  const gap = 16, bw = (CW - gap) / 2, bh = 92;
  quiz.options.slice(0, 4).forEach((o, i) => {
    const bx = X + (i % 2) * (bw + gap);
    const by = y + Math.floor(i / 2) * (bh + gap);
    g.strokeStyle = C.white;
    g.lineWidth = 3;
    g.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
    g.fillStyle = C.white;
    g.fillRect(bx, by, 72, bh);
    g.fillStyle = C.black;
    g.font = F.head(48);
    g.textAlign = "center";
    g.fillText("ABCD"[i], bx + 36, by + 64);
    g.textAlign = "left";
    g.fillStyle = C.white;
    fitText(g, o.name, bx + 96, by + 60, bw - 120, (s) => F.body(700, s), 38, 22);
  });
  y += bh * 2 + gap + 50;

  // 초록 버튼 (오프셋 그림자)
  const bh2 = 100;
  g.fillStyle = C.white;
  g.fillRect(X + 10, y + 10, CW, bh2);
  g.fillStyle = C.green;
  g.fillRect(X, y, CW, bh2);
  g.strokeStyle = C.black;
  g.lineWidth = 3;
  g.strokeRect(X + 1.5, y + 1.5, CW - 3, bh2 - 3);
  g.fillStyle = C.black;
  g.font = F.ko(800, 48);
  g.textAlign = "center";
  g.fillText("링크 눌러서 정답 맞히기", W / 2, y + 66);
  g.textAlign = "left";

  // 맨 아래 띠
  g.fillStyle = C.muted;
  g.font = F.head(30);
  g.textAlign = "center";
  g.fillText("GUESS MY NO.1. · LAB CHASM 2026 · GUESS MY NO.1.", W / 2, H - 50);
  g.textAlign = "left";

  return new Promise((r) => cv.toBlob(r, "image/png"));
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
