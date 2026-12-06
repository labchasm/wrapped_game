// 인스타 스토리용 공유 이미지 (1080x1920). 정답은 절대 그리지 않음.
const W = 1080, H = 1920;

export async function makeStoryImage(quiz) {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  const css = getComputedStyle(document.documentElement);
  const v = (k, d) => css.getPropertyValue(k).trim() || d;
  const bg = v("--bg", "#0e0e0e"), text = v("--text", "#f4f4f4"), muted = v("--muted", "#9a9a9a"), accent = v("--accent", "#d7ff3a"), surface = v("--surface", "#1a1a1a");
  const font = (w, s) => `${w} ${s}px "Pretendard Variable", "Pretendard", "Apple SD Gothic Neo", system-ui, sans-serif`;

  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = text;
  g.font = font(800, 40);
  g.fillText("LAB CHASM", 90, 150);
  g.fillStyle = accent;
  g.font = font(900, 120);
  g.fillText("GUESS", 90, 330);
  g.fillText("MY NO.1.", 90, 460);

  g.fillStyle = text;
  g.font = font(700, 50);
  const who = quiz.nickname ? `@${quiz.nickname}의` : "나의";
  g.fillText(`${who} 2026년 1위 아티스트는?`, 90, 600, W - 180);

  // 단서
  let y = 700;
  const rows = [{ rank: 1, name: "? ? ?" }, ...quiz.clues.artists];
  g.fillStyle = surface;
  roundRect(g, 70, y - 20, W - 140, rows.length * 100 + 40, 36);
  for (const a of rows) {
    y += 70;
    g.fillStyle = muted;
    g.font = font(800, 44);
    g.fillText(String(a.rank), 120, y);
    g.fillStyle = a.rank === 1 ? accent : text;
    g.font = font(700, 50);
    g.fillText(a.name, 200, y, W - 420);
    if (a.temperature != null) {
      g.fillStyle = accent;
      g.font = font(800, 44);
      g.textAlign = "right";
      g.fillText(`${a.temperature}°`, W - 120, y);
      g.textAlign = "left";
    }
    y += 30;
  }

  // 보기
  y += 90;
  g.fillStyle = muted;
  g.font = font(700, 38);
  g.fillText("보기", 90, y);
  y += 30;
  quiz.options.forEach((o, i) => {
    const x = 70 + (i % 2) * ((W - 140) / 2 + 10);
    const yy = y + Math.floor(i / 2) * 140;
    g.fillStyle = surface;
    roundRect(g, x, yy, (W - 140) / 2 - 10, 120, 28);
    g.fillStyle = text;
    g.font = font(700, 42);
    g.fillText(`${"①②③④"[i]} ${o.name}`, x + 30, yy + 76, (W - 140) / 2 - 70);
  });

  g.fillStyle = muted;
  g.font = font(600, 40);
  g.textAlign = "center";
  g.fillText("나를 얼마나 잘 아는지 테스트해 봐", W / 2, H - 200);
  g.fillStyle = text;
  g.font = font(800, 40);
  g.fillText("링크에서 정답 맞히기 →", W / 2, H - 140);
  g.textAlign = "left";

  return new Promise((r) => cv.toBlob(r, "image/png"));
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fill();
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
