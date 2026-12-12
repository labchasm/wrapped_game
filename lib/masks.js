// 원본 결산 이미지에서 1위를 가릴 위치 (브라우저·서버 공용. 서버 전용 코드를 넣지 말 것)
//
// 플랫폼별로 "결산 카드" 안의 위치를 미리 정해둠 (카드 크기에 대한 비율, 0~1).
// - 스포티파이 요약 카드·애플 리플레이: 공유용 이미지(9:16) 전체가 카드
// - 유튜브 뮤직: 고정 위치 없이 AI가 찾아준 1위 이름·사진 위치만으로 가림 (맨 아래 "정해진 모양이 아닌 캡처")
// - 멜론: 폰 화면 캡처라 카드 위치가 기종마다 달라서 서버가 색으로 카드 영역을 찾음 (lib/maskImage.js)
// 어느 줄을 가릴지는 buildClues() 의 masked 표시를 그대로 따름 (텍스트 문제와 같은 기준).
// 여기에 더해 AI가 이미지에서 찾아준 1위 아티스트 이름·사진 위치도 가림 (lib/ai.js readWrappedImage)
// → 곡·앨범 제목은 보이고 그 아래 아티스트 이름만 가려짐. 정해진 모양이 아닌 캡처도 AI 위치로 사진 문제 가능

const STORY = 9 / 16;
const RATIO_TOLERANCE = 0.012;

const row = (x, w, y, h) => ({ x, y, w, h, kind: "row" });
const art = (x, y, w, h) => ({ x, y, w, h, kind: "art" });

// 스포티파이 요약 카드 (1080x1920 기준으로 잼)
const SPOTIFY = {
  art: art(0.13, 0.042, 0.74, 0.418),
  artistRow: (i) => row(0.098, 0.42, 0.586 + i * 0.029, 0.03),
  songRow: (i) => row(0.548, 0.42, 0.586 + i * 0.029, 0.03),
};
// 스포티파이는 사람마다 글자 크기·줄 간격이 달라서, 서버가 실제 글자 줄을 찾으면 그 위치를 씀
// lines: { artist: [{y,h}...], song: [...] } (1~5위 줄, 카드 기준) — 없으면 위 고정 위치
const spotifyRow = (col, i, lines) => {
  const base = col === "artist" ? SPOTIFY.artistRow(i) : SPOTIFY.songRow(i);
  const l = lines?.[col]?.[i];
  return l ? { ...base, y: l.y, h: l.h } : base;
};

// 애플 뮤직 리플레이 (1080x1920 기준)
const APPLE = {
  photo: art(0.565, 0.262, 0.435, 0.262),
  songArt: art(0.565, 0.462, 0.435, 0.258),
  albumArt: art(0.565, 0.71, 0.435, 0.236),
  artistRow: (i) => row(0.098, 0.48, 0.344 + i * 0.033, 0.034),
  songRow: (i) => row(0.098, 0.48, [0.537, 0.583, 0.630][i], 0.047),
  albumRow: (i) => row(0.098, 0.48, [0.775, 0.822, 0.872][i], 0.047),
};

// 멜론 '나의 최애 아티스트 TOP5' 카드 (카드 영역 기준)
const MELON = {
  artistRow: (i) => row(0.03, 0.62, 0.125 + i * 0.178, 0.16),
};

// 이미지가 템플릿을 쓸 수 있는 모양인지
export function fitsTemplate(platform, width, height) {
  if (!width || !height) return false;
  if (platform === "Spotify" || platform === "Apple Music") return Math.abs(width / height - STORY) < RATIO_TOLERANCE;
  return platform === "Melon";
}

// 가릴 위치 정하기 (서버에서 한 번 정해 서명한 뒤, 미리보기와 저장 이미지가 똑같이 씀)
// - clues: buildClues() 결과. 곡·앨범은 제목을 보여주고 아티스트 이름만 가림(artist_masked). 제목에 1위 이름이 있으면 줄 전체(masked)
// - card: 이미지 안의 카드 영역 {x,y,w,h} (0~1). 템플릿을 못 쓰면 null
// - lines: 스포티파이 글자 줄 위치 (서버가 찾음, 없어도 됨)
// - ai: { names, images } — AI가 알려준 1위 아티스트 이름·사진 위치 (이미지 비율). 없어도 됨
// 반환: { crop, rects, source } — crop 은 이미지 기준, rects 는 crop 기준 비율. 쓸 수 없으면 null
export function maskPlan(clues, card, lines = null, ai = null) {
  const plan = rawPlan(clues, card, lines, ai);
  return plan && { ...plan, rects: tidyRects(plan.rects) };
}

function rawPlan(clues, card, lines, ai) {
  const p = clues?.platform;
  const songs = clues?.songs || [], albums = clues?.albums || [];
  const whole = (x) => !!x?.masked; // 제목까지 가릴 줄
  const byTop = (x) => !!(x?.masked || x?.artist_masked); // 1위 아티스트 곡·앨범 (옛 데이터는 masked)
  // 화면에 1위 이름이 적혀 있을 곳 수: 아티스트 목록 1곳 + 애플은 곡·앨범 아래 아티스트 줄
  const need = 1 + (p === "Apple Music" ? songs.filter(byTop).slice(0, 3).length + albums.filter(byTop).slice(0, 3).length : 0);
  // 유튜브 뮤직은 1위 카드에 큰 사진이 있어서, AI가 사진 위치를 못 찾으면 사진 문제를 쓰지 않음
  const useAI = (ai?.names?.length || 0) >= need && (p !== "YouTube Music" || (ai?.images?.length || 0) > 0);
  const aiRects = (crop) =>
    useAI
      ? [
          ...ai.images.map((b) => ({ ...pad(b, 0.01, 0.01), kind: "art" })),
          ...ai.names.map((b) => ({ ...pad(b, 0.015, Math.max(0.004, b.h * 0.3)), kind: "row" })),
        ].map((r) => toCrop(r, crop)).filter(Boolean)
      : [];

  const full = { x: 0, y: 0, w: 1, h: 1 };
  if (p === "Spotify" && card) {
    const rects = [SPOTIFY.art, spotifyRow("artist", 0, lines)];
    songs.forEach((x, i) => whole(x) && i < 5 && rects.push(spotifyRow("song", i, lines)));
    return { crop: full, rects: [...rects, ...aiRects(full)], source: useAI ? "ai" : "template" };
  }
  if (p === "Apple Music" && card) {
    const rects = [APPLE.photo, APPLE.artistRow(0)];
    if (byTop(songs[0])) rects.push(APPLE.songArt);
    if (byTop(albums[0])) rects.push(APPLE.albumArt);
    // AI 위치가 있으면 제목은 두고 아티스트 이름만, 없으면 예전처럼 줄 전체
    const rowHidden = useAI ? whole : byTop;
    songs.forEach((x, i) => rowHidden(x) && i < 3 && rects.push(APPLE.songRow(i)));
    albums.forEach((x, i) => rowHidden(x) && i < 3 && rects.push(APPLE.albumRow(i)));
    return { crop: full, rects: [...rects, ...aiRects(full)], source: useAI ? "ai" : "template" };
  }
  if (p === "Melon" && card) {
    return { crop: card, rects: [MELON.artistRow(0), ...aiRects(card)], source: useAI ? "ai" : "template" };
  }
  // 정해진 모양이 아닌 캡처: AI가 알려준 위치만으로 가림
  if (useAI) return { crop: full, rects: aiRects(full), source: "ai" };
  return null;
}

// 템플릿 상자와 AI 상자가 살짝 어긋나게 겹치면 울퉁불퉁해 보여서, 크게 겹치는 상자는 하나로 합침
// - 한쪽이 다른 쪽에 많이 덮이면(작은 쪽 넓이의 30% 이상) 합치고, 종류는 넓은 쪽을 따름
// - 같은 줄의 글자 가림막(row)끼리는 세로로 절반 넘게 겹치고 가로로 붙어 있으면 합침
// 겹침이 조금뿐인 상자(애플의 커버 3장, 이름 줄과 옆 사진 등)는 그대로 둠
export function tidyRects(rects) {
  const list = rects.map((r) => ({ ...r }));
  const area = (r) => r.w * r.h;
  const inter = (a, b) => {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return { w, h };
  };
  const shouldMerge = (a, b) => {
    const { w, h } = inter(a, b);
    if (w > 0 && h > 0 && (w * h) / Math.min(area(a), area(b)) >= 0.3) return true;
    return a.kind === "row" && b.kind === "row" && w > -0.01 && h / Math.min(a.h, b.h) > 0.5;
  };
  for (let merged = true; merged; ) {
    merged = false;
    outer: for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (!shouldMerge(a, b)) continue;
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        list[i] = {
          x, y,
          w: Math.max(a.x + a.w, b.x + b.w) - x,
          h: Math.max(a.y + a.h, b.y + b.h) - y,
          kind: area(a) >= area(b) ? a.kind : b.kind,
        };
        list.splice(j, 1);
        merged = true;
        break outer;
      }
  }
  // 검은 사진 상자가 위에 오게 (초록 줄이 사진 테두리를 덮지 않게)
  return [...list.filter((r) => r.kind !== "art"), ...list.filter((r) => r.kind === "art")];
}

// 상자를 조금 넓힘 (AI 위치가 몇 픽셀 어긋나도 글자가 삐져나오지 않게)
const pad = (b, px, py) => {
  const x = Math.max(0, b.x - px), y = Math.max(0, b.y - py);
  return { x, y, w: Math.min(1, b.x + b.w + px) - x, h: Math.min(1, b.y + b.h + py) - y };
};
// 이미지 기준 → crop 기준 비율. crop 밖이면 버림
const toCrop = (r, c) => {
  const x0 = Math.max(0, (r.x - c.x) / c.w), y0 = Math.max(0, (r.y - c.y) / c.h);
  const x1 = Math.min(1, (r.x + r.w - c.x) / c.w), y1 = Math.min(1, (r.y + r.h - c.y) / c.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0, kind: r.kind } : null;
};

// 서명·전송용으로 숫자를 줄임
export function roundPlan(plan) {
  if (!plan) return null;
  const r = (v) => Math.round(v * 10000) / 10000;
  const box = (b) => ({ x: r(b.x), y: r(b.y), w: r(b.w), h: r(b.h) });
  return { crop: box(plan.crop), rects: plan.rects.map((b) => ({ ...box(b), kind: b.kind })), source: plan.source };
}

// 캔버스(브라우저 미리보기)에 가림 그리기. 서버(lib/maskImage.js)와 같은 모양
export const MASK_STYLE = { row: "#18D85F", art: "#101010", border: "#18D85F" };
