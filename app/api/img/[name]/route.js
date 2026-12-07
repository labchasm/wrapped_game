// 로컬 개발용: .data/images 의 게임 이미지 보여주기 (운영은 Supabase Storage 주소를 바로 씀)
import { readLocalImage } from "@/lib/images";

export async function GET(_req, { params }) {
  const buf = await readLocalImage((await params).name);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(buf, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
}
