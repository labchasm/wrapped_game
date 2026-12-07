// 아티스트 이름 비교 (브라우저·서버 공용. 서버 전용 코드를 넣지 말 것)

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
