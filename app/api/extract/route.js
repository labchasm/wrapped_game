// 결산 이미지 → 청취 정보 추출. 원본은 저장하지 않음.
// 원본 사진 문제를 쓸 수 있는 이미지면 가릴 위치(plan)와 서명(token)을 돌려줌
// → 확인 화면 미리보기가 이 plan 으로 그리고, 퀴즈 만들 때 같은 이미지·plan 을 다시 받아 가린 버전만 저장
import { hasClaude, readWrappedImage } from "@/lib/claude";
import { json, route } from "@/lib/http";
import { verifySpotifySongs } from "@/lib/songs";
import { planFor } from "@/lib/maskImage";
import { signImage, signNames } from "@/lib/images";
import { buildClues } from "@/lib/clues";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX = 8 * 1024 * 1024;

export const POST = route(async (req) => {
  if (!hasClaude()) return json({ manual: true, error: "지금은 자동 인식을 쓸 수 없어요. 직접 입력해 주세요." }, 503);
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  if (!file || typeof file === "string") return json({ error: "이미지를 올려주세요." }, 400);
  if (!TYPES.includes(file.type)) return json({ error: "JPG 또는 PNG 이미지만 올릴 수 있어요." }, 400);
  if (file.size > MAX) return json({ error: "이미지가 너무 커요. (최대 8MB)" }, 400);
  const buf = Buffer.from(await file.arrayBuffer());
  const { data, boxes } = await readWrappedImage(buf);
  // 스포티파이 곡 아티스트는 AI 추정 → 애플 뮤직으로 확인
  if (data.platform === "Spotify" && data.songs.length) {
    data.songs = await verifySpotifySongs(data.songs, data.artists.map((a) => a.name));
  }
  const answer = data.artists[0].name;
  const plan = await planFor(buf, buildClues(data), boxes).catch((e) => (console.error("mask plan failed", e), null));
  const names = data.artists.map((a) => a.name);
  return json({
    data,
    extracted: { names, sig: signNames(names) },
    image: plan ? { token: signImage(buf, plan, answer), plan, answer, platform: data.platform } : null,
  });
});
