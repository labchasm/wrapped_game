// 서버 전용: 결산 이미지에 가림 처리 → 게임용 JPEG
import sharp from "sharp";
import { MASK_STYLE, fitsTemplate, maskPlan } from "./masks.js";

export const OUT_WIDTH = 720;

// 멜론 카드 찾기: 카드 왼쪽 여백(가로 12% 지점)을 위에서 아래로 훑어 가장 긴 단색 구간 = 카드 세로 범위,
// 그 구간 가운데 줄을 가로로 훑어 가장 긴 단색 구간 = 카드 가로 범위
export async function detectMelonCard(buf) {
  const { data, info } = await sharp(buf).rotate().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;
  const px = (x, y) => {
    const i = (y * W + x) * C;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const diff = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const longestRun = (len, at) => {
    let best = [0, 0], start = 0, prev = at(0);
    for (let i = 1; i <= len; i++) {
      const c = i < len ? at(i) : null;
      if (!c || diff(c, prev) > 24) {
        if (i - 1 - start > best[1] - best[0]) best = [start, i - 1];
        start = i;
      }
      if (c) prev = c;
    }
    return best;
  };
  const [top, bottom] = longestRun(H, (y) => px(Math.round(W * 0.12), y));
  const mid = Math.round((top + bottom) / 2);
  // 카드 안 가로줄은 사진·글자가 있어서, 아래쪽 여백 근처 줄(카드 높이 97% 지점)로 폭을 잼
  const yEdge = Math.round(top + (bottom - top) * 0.97);
  const [left, right] = longestRun(W, (x) => px(x, yEdge));
  const card = { x: left / W, y: top / H, w: (right - left) / W, h: (bottom - top) / H };
  const ratio = (right - left) / (bottom - top); // 카드 가로/세로 (실측 약 0.73~0.75)
  const ok = card.h > 0.35 && card.w > 0.6 && ratio > 0.6 && ratio < 0.9 && mid > 0;
  return ok ? card : null;
}

// 업로드 이미지에서 쓸 수 있는 카드 영역 (없으면 null → 텍스트 문제)
export async function findCard(buf, platform) {
  const meta = await sharp(buf).rotate().metadata();
  const w = meta.autoOrient?.width || meta.width, h = meta.autoOrient?.height || meta.height;
  if (!fitsTemplate(platform, w, h)) return null;
  if (platform === "Melon") return detectMelonCard(buf);
  return { x: 0, y: 0, w: 1, h: 1 };
}

// 가린 게임용 이미지 만들기. debug 면 반투명으로 (위치 확인용)
export async function renderMasked(buf, clues, card, { debug = false } = {}) {
  const plan = maskPlan(clues, card);
  if (!plan) return null;
  const base = sharp(buf).rotate();
  const meta = await base.metadata();
  const W = meta.autoOrient?.width || meta.width, H = meta.autoOrient?.height || meta.height;
  const c = plan.crop;
  const left = Math.max(0, Math.round(c.x * W)), top = Math.max(0, Math.round(c.y * H));
  const cw = Math.min(W - left, Math.round(c.w * W)), ch = Math.min(H - top, Math.round(c.h * H));
  const outH = Math.round((ch / cw) * OUT_WIDTH);
  const op = debug ? 0.55 : 1;
  const shapes = plan.rects.map((r) => {
    const x = r.x * OUT_WIDTH, y = r.y * outH, w = r.w * OUT_WIDTH, h = r.h * outH;
    return r.kind === "art"
      ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${MASK_STYLE.art}" fill-opacity="${op}" stroke="${MASK_STYLE.border}" stroke-width="6"/>`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${MASK_STYLE.row}" fill-opacity="${op}"/>`;
  });
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OUT_WIDTH}" height="${outH}">${shapes.join("")}</svg>`);
  const out = await base
    .extract({ left, top, width: cw, height: ch })
    .resize({ width: OUT_WIDTH })
    .composite([{ input: svg, top: 0, left: 0 }])
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
  return { buffer: out, width: OUT_WIDTH, height: outH };
}
