// 스포티파이 요약 카드에는 곡의 아티스트가 없음.
// Claude 의 추정을 그대로 믿지 않고 애플 뮤직 검색으로 확인한다.
//   - 확인됨      → 그 아티스트 사용
//   - 못 찾음     → 아티스트 모름(null). 가리지 않고 제목만 보여줌
//   - 검색 오류   → Claude 추정 유지 (정답 노출보다는 잘못 가리는 쪽이 안전)
import { lookupArtist, norm, sameArtist } from "./artists.js";

async function searchSongs(term, country) {
  const u = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=song&limit=25`;
  const r = await fetch(u, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`itunes ${r.status}`);
  const text = await r.text();
  if (!text.trim()) throw new Error("itunes empty (rate limited)");
  return JSON.parse(text).results || [];
}

// "Going Shopping" vs "Going Shopping (feat. X)" / "Going Shopping - Single" 같은 차이는 같은 곡으로 봄
const sameTitle = (a, b) => {
  const strip = (s) => norm(String(s || "").replace(/\s*[([].*?[)\]]/g, "").replace(/\s+-\s+.*$/, ""));
  const x = strip(a), y = strip(b);
  return !!x && !!y && (x === y || (x.length >= 4 && (x.startsWith(y) || y.startsWith(x))));
};

// 애플 뮤직은 한글 이름을 영문으로 돌려주기도 해서(실리카겔 → Silica Gel) 이름 대신 artistId 로도 비교
async function candidateIds(candidates) {
  const ids = new Map();
  for (const c of candidates) {
    const r = await lookupArtist(c).catch(() => null);
    if (r?.status === "found") ids.set(r.id, c);
  }
  return ids;
}

// 한 곡의 아티스트 확인. candidates = [Claude 추정, 이 사람의 탑 아티스트들]
async function verifyOne(title, candidates, ids) {
  const who = (x) => candidates.find((c) => c && sameArtist(x.artistName, c)) || ids.get(`am:${x.artistId}`);
  const queries = [];
  for (const c of candidates) if (c && !queries.some((q) => sameArtist(q.artist, c))) queries.push({ artist: c, term: `${title} ${c}` });
  queries.push({ artist: null, term: title });

  let errored = false;
  // 요청 수를 줄이려고: 추정 아티스트 1회 + 제목만 1회 (최대 2회)
  for (const q of [queries[0], queries[queries.length - 1]].filter((v, i, a) => v && a.indexOf(v) === i)) {
    for (const country of ["kr", "us"]) {
      let res;
      try {
        res = await searchSongs(q.term, country);
      } catch {
        errored = true;
        continue;
      }
      const hit = res.find((x) => sameTitle(x.trackName, title) && who(x));
      if (hit) return { status: "found", artist: who(hit) };
    }
  }
  return { status: errored ? "error" : "notfound" };
}

export async function verifySpotifySongs(songs, topArtists) {
  const ids = await candidateIds([...new Set([...topArtists, ...songs.map((s) => s.artist).filter(Boolean)])]);
  return Promise.all(
    songs.map(async (s) => {
      // 이 사람의 탑 아티스트 곡인지가 중요함 (1위 곡이면 가려야 하므로)
      const candidates = [s.artist, ...topArtists].filter(Boolean);
      const r = await verifyOne(s.title, candidates, ids).catch(() => ({ status: "error" }));
      if (r.status === "found") return { ...s, artist: r.artist, artist_guessed: true, artist_checked: "apple" };
      if (r.status === "notfound") return { ...s, artist: null, artist_guessed: true, artist_checked: "none" };
      return { ...s, artist_guessed: true, artist_checked: "ai" };
    })
  );
}
