// 서버 전용: 게임용(가린) 결산 이미지 저장·삭제·서명
// Supabase 가 있으면 Storage 공개 버킷 quiz-images, 없으면 로컬 .data/images (주소 /api/img/파일이름)
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { backend, supa } from "./store.js";

const BUCKET = "quiz-images";
const LOCAL_DIR = path.join(process.cwd(), ".data", "images");
const secret = () => process.env.IMAGE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.OPENAI_API_KEY || "local-dev";

// 인식에 쓴 이미지·가릴 위치·정답이 퀴즈 만들 때 그대로인지 확인하는 서명 (바꿔치기 방지)
export function signImage(buf, plan, answer) {
  const h = createHash("sha256").update(buf).digest();
  return createHmac("sha256", secret()).update(h).update("|" + JSON.stringify(plan ?? null) + "|" + String(answer ?? "")).digest("hex");
}
export function verifyImage(buf, plan, answer, token) {
  if (typeof token !== "string" || token.length !== 64) return false;
  const a = Buffer.from(signImage(buf, plan, answer), "hex"), b = Buffer.from(token, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

// AI가 이미지에서 읽은 아티스트 이름 목록 서명 → 퀴즈 만들 때 "사용자가 직접 고친 이름"만 골라내기 위함
const namesKey = (names) => JSON.stringify((names || []).map((n) => String(n || "").trim()));
export function signNames(names) {
  return createHmac("sha256", secret()).update("names:" + namesKey(names)).digest("hex");
}
export function verifiedNames(extracted) {
  const names = Array.isArray(extracted?.names) ? extracted.names.slice(0, 10).map((n) => String(n || "").trim()) : [];
  if (!names.length || typeof extracted.sig !== "string" || extracted.sig.length !== 64) return [];
  const a = Buffer.from(signNames(names), "hex"), b = Buffer.from(extracted.sig, "hex");
  return a.length === b.length && timingSafeEqual(a, b) ? names : [];
}

export async function saveQuizImage(buf) {
  const name = `${randomUUID()}.jpg`;
  if (backend === "supabase") {
    const up = () => supa().storage.from(BUCKET).upload(name, buf, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
    let { error } = await up();
    if (error && /not.?found/i.test(error.message)) {
      await supa().storage.createBucket(BUCKET, { public: true, fileSizeLimit: 2 * 1024 * 1024, allowedMimeTypes: ["image/jpeg"] });
      ({ error } = await up());
    }
    if (error) throw new Error(`image upload: ${error.message}`);
    return supa().storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
  }
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_DIR, name), buf);
  return `/api/img/${name}`;
}

const nameOf = (url) => String(url || "").split("/").pop().split("?")[0];

export async function removeQuizImage(url) {
  const name = nameOf(url);
  if (!/^[0-9a-f-]{36}\.jpg$/.test(name)) return;
  if (backend === "supabase") {
    await supa().storage.from(BUCKET).remove([name]);
    return;
  }
  await fs.rm(path.join(LOCAL_DIR, name), { force: true });
}

// 기존 공개 버킷의 정확한 가림 처리 이미지 주소만 허용. 임의 외부 URL 금지.
export async function readMaskedQuizImage(url) {
  const name=nameOf(url);
  if(!/^[0-9a-f-]{36}\.jpg$/.test(name))return null;
  if(backend==="local")return url===`/api/img/${name}`?readLocalImage(name):null;
  const bucket=supa().storage.from(BUCKET);
  if(url!==bucket.getPublicUrl(name).data.publicUrl)return null;
  const {data,error}=await bucket.download(name);
  if(error||!data||data.size>2*1024*1024)return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function readLocalImage(name) {
  if (backend === "supabase" || !/^[0-9a-f-]{36}\.jpg$/.test(name)) return null;
  return fs.readFile(path.join(LOCAL_DIR, name)).catch(() => null);
}
