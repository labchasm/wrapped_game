// 아티스트 이름 정규화 + 애플 뮤직(iTunes) 검색으로 실존 확인 / 고유 ID 부여
import { upsertIgnore } from "./store.js";

export const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]/gu, "");

// "윤하 (YOUNHA)" → ["윤하", "YOUNHA"] / "혁오 & Sunset Rollercoaster" → ["혁오", "Sunset Rollercoaster"]
export function nameParts(s) {
  const raw = String(s || "");
  const inParens = [...raw.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]);
  const base = raw.replace(/\([^)]*\)/g, " ");
  return [...base.split(/\s*(?:&|,|×)\s*|\s+(?:feat\.?|ft\.?|with|x)\s+/i), ...inParens].map(norm).filter((p) => p.length >= 1);
}

// 두 이름이 같은 아티스트를 가리키는지 (느슨하게)
export function sameArtist(a, b) {
  const A = nameParts(a), B = nameParts(b);
  if (!A.length || !B.length) return false;
  return A.some((x) => B.some((y) => x === y || (x.length >= 3 && y.length >= 3 && (x.includes(y) || y.includes(x)))));
}

// 곡/앨범 아티스트 표기에 정답 아티스트가 들어 있는지 ("혁오 & Sunset Rollercoaster" ⊃ "혁오")
export function creditsInclude(credit, artist) {
  if (!credit) return false;
  const C = nameParts(credit), A = nameParts(artist);
  return A.some((a) => C.some((c) => c === a || (a.length >= 3 && c.includes(a))));
}

const CJK = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const memo = new Map();

async function itunesArtist(term, country) {
  const u = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=musicArtist&limit=5`;
  const r = await fetch(u, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`itunes ${r.status}`);
  const text = await r.text();
  if (!text.trim()) throw new Error("itunes empty (rate limited)");
  return JSON.parse(text).results || [];
}

// 이름으로 아티스트 찾기.
// 결과: { status: "found", id, name } | { status: "notfound" } | { status: "error" } (검색 제한·네트워크 문제)
// 애플 뮤직은 한글 이름을 영문으로 돌려주는 경우가 많아서(실리카겔 → Silica Gel)
// 한글·한자·가나 이름은 이름 비교 없이 첫 결과를 인정함.
export async function lookupArtist(name) {
  const term = String(name || "").trim();
  if (!term) return { status: "notfound" };
  const key = norm(term);
  if (memo.has(key)) return memo.get(key);
  let errored = false;
  for (const country of CJK.test(term) ? ["kr", "jp"] : ["kr", "us"]) {
    let res;
    try {
      res = await itunesArtist(term, country);
    } catch {
      errored = true;
      continue;
    }
    const hit = CJK.test(term) ? res[0] : res.find((x) => sameArtist(x.artistName, term));
    if (hit) {
      const out = { status: "found", id: `am:${hit.artistId}`, name: hit.artistName };
      memo.set(key, out);
      return out;
    }
  }
  const out = { status: errored ? "error" : "notfound" };
  if (!errored) memo.set(key, out);
  return out;
}

// 고유 ID 부여. 못 찾으면 이름 기반 ID. 화면에는 항상 원래 표기(name)를 씀
export async function resolveArtist(name) {
  const found = await lookupArtist(name).catch(() => ({ status: "error" }));
  const a = found.status === "found" ? { id: found.id, name: String(name).trim() } : { id: `n:${norm(name)}`, name: String(name).trim() };
  await upsertIgnore("artists", [a]);
  return a;
}
