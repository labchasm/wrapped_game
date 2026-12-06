// 결산 이미지 → 청취 정보 추출. 이미지는 저장하지 않고 메모리에서만 읽고 버림.
import { hasClaude, readWrappedImage } from "@/lib/claude";
import { json, route } from "@/lib/http";
import { verifySpotifySongs } from "@/lib/songs";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX = 8 * 1024 * 1024;

export const POST = route(async (req) => {
  if (!hasClaude()) return json({ manual: true, error: "지금은 자동 인식을 쓸 수 없어요. 직접 입력해 주세요." }, 503);
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  if (!file || typeof file === "string") return json({ error: "이미지를 올려주세요." }, 400);
  if (!TYPES.includes(file.type)) return json({ error: "JPG 또는 PNG 이미지만 올릴 수 있어요." }, 400);
  if (file.size > MAX) return json({ error: "이미지가 너무 커요. (최대 8MB)" }, 400);
  const data = await readWrappedImage(Buffer.from(await file.arrayBuffer()), file.type);
  // 스포티파이 곡 아티스트는 AI 추정 → 애플 뮤직으로 확인
  if (data.platform === "Spotify" && data.songs.length) {
    data.songs = await verifySpotifySongs(data.songs, data.artists.map((a) => a.name));
  }
  return json({ data });
});
