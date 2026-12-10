// 1위를 가린 단서 만들기 (브라우저·서버 공용)
import { creditsInclude } from "./names.js";

// 1위를 가린 단서. 1위 아티스트의 곡·앨범은 제목은 보여주고 아티스트 이름만 가림 (artist_masked)
// 제목 안에 1위 이름이 들어 있으면 (예: "곡 (feat. 1위)") 그 줄 전체를 가림 (masked)
export function buildClues(w) {
  const answer = w.artists[0].name;
  const item = (x, i, showArtist) => {
    if (creditsInclude(x.title, answer)) return { rank: i + 1, masked: true };
    if (creditsInclude(x.artist, answer)) return { rank: i + 1, title: x.title, artist: null, artist_masked: true };
    return { rank: i + 1, title: x.title, artist: showArtist ? x.artist : null };
  };
  return {
    platform: w.platform,
    artists: w.artists.slice(1).map((a, i) => ({ rank: i + 2, name: a.name, temperature: a.temperature })),
    songs: w.songs.map((x, i) => item(x, i, !x.artist_guessed)),
    albums: w.albums.map((x, i) => item(x, i, true)),
    minutes: w.minutes,
    genre: w.genre,
  };
}
