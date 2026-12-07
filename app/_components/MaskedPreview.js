"use client";
// 확인 화면: 원본 결산에 1위를 가린 모습 미리보기 (서버 lib/maskImage.js 와 같은 위치·모양)
import { useEffect, useRef } from "react";
import { MASK_STYLE, maskPlan } from "@/lib/masks";

const OUT = 720;

export default function MaskedPreview({ dataUrl, clues, card }) {
  const ref = useRef(null);
  const key = JSON.stringify([clues, card]);
  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = () => {
      const cv = ref.current;
      const plan = maskPlan(clues, card);
      if (!alive || !cv || !plan) return;
      const { x, y, w, h } = plan.crop;
      const sx = x * img.naturalWidth, sy = y * img.naturalHeight, sw = w * img.naturalWidth, sh = h * img.naturalHeight;
      cv.width = OUT;
      cv.height = Math.round((sh / sw) * OUT);
      const g = cv.getContext("2d");
      g.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      for (const r of plan.rects) {
        const rx = r.x * cv.width, ry = r.y * cv.height, rw = r.w * cv.width, rh = r.h * cv.height;
        g.fillStyle = r.kind === "art" ? MASK_STYLE.art : MASK_STYLE.row;
        g.fillRect(rx, ry, rw, rh);
        if (r.kind === "art") {
          g.strokeStyle = MASK_STYLE.border;
          g.lineWidth = 6;
          g.strokeRect(rx, ry, rw, rh);
        }
      }
    };
    img.src = dataUrl;
    return () => {
      alive = false;
    };
    // key 로 clues·card 변경 감지
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataUrl, key]);
  return <canvas ref={ref} className="quiz-img" aria-label="1위를 가린 내 결산 미리보기" />;
}
