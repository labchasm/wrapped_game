"use client";
// 확인 화면: 원본 결산에 1위를 가린 모습 미리보기
// 서버가 정한 가릴 위치(plan)를 그대로 그림 → 저장되는 이미지(lib/maskImage.js renderMasked)와 같은 모양
import { useEffect, useRef } from "react";
import { MASK_STYLE } from "@/lib/masks";
import { useT } from "./Lang";

const OUT = 720;

export default function MaskedPreview({ dataUrl, plan }) {
  const { t } = useT();
  const ref = useRef(null);
  const key = JSON.stringify(plan);
  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = () => {
      const cv = ref.current;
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
    // key 로 plan 변경 감지
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataUrl, key]);
  return <canvas ref={ref} className="quiz-img" aria-label={t("me_masked_alt")} />;
}
