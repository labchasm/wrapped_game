// 원본 결산 이미지에서 1위를 가릴 위치 (브라우저·서버 공용. 서버 전용 코드를 넣지 말 것)
//
// 플랫폼별로 "결산 카드" 안의 위치를 미리 정해둠 (카드 크기에 대한 비율, 0~1).
// - 스포티파이 요약 카드·애플 리플레이: 공유용 이미지(9:16) 전체가 카드
// - 멜론: 폰 화면 캡처라 카드 위치가 기종마다 달라서 서버가 색으로 카드 영역을 찾음 (lib/maskImage.js)
// 어느 줄을 가릴지는 buildClues() 의 masked 표시를 그대로 따름 (텍스트 문제와 같은 기준).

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

// card: 이미지 안의 카드 영역 {x,y,w,h} (0~1). 스포티파이·애플은 전체. lines: 스포티파이 글자 줄 위치 (서버가 찾음, 없어도 됨)
// 반환: { crop, rects } — crop 은 이미지 기준, rects 는 crop(=카드) 기준 비율. 쓸 수 없으면 null
export function maskPlan(clues, card, lines = null) {
  const p = clues?.platform;
  const rects = [];
  const songMasked = (i) => !!clues.songs?.[i]?.masked;
  const albumMasked = (i) => !!clues.albums?.[i]?.masked;
  if (p === "Spotify") {
    rects.push(SPOTIFY.art, spotifyRow("artist", 0, lines));
    (clues.songs || []).forEach((_, i) => songMasked(i) && i < 5 && rects.push(spotifyRow("song", i, lines)));
    return { crop: { x: 0, y: 0, w: 1, h: 1 }, rects };
  }
  if (p === "Apple Music") {
    rects.push(APPLE.photo, APPLE.artistRow(0));
    if (songMasked(0)) rects.push(APPLE.songArt);
    if (albumMasked(0)) rects.push(APPLE.albumArt);
    (clues.songs || []).forEach((_, i) => songMasked(i) && i < 3 && rects.push(APPLE.songRow(i)));
    (clues.albums || []).forEach((_, i) => albumMasked(i) && i < 3 && rects.push(APPLE.albumRow(i)));
    return { crop: { x: 0, y: 0, w: 1, h: 1 }, rects };
  }
  if (p === "Melon" && card) {
    rects.push(MELON.artistRow(0));
    return { crop: card, rects };
  }
  return null;
}

// 캔버스(브라우저 미리보기)에 가림 그리기. 서버(lib/maskImage.js)와 같은 모양
export const MASK_STYLE = { row: "#18D85F", art: "#101010", border: "#18D85F" };
