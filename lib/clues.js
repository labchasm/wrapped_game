// 1위를 가린 단서 만들기 (브라우저·서버 공용)
import { creditsInclude } from "./names.js";

// 1위를 가린 단서. 1위 아티스트의 곡·앨범은 ??? 로 가림
export function buildClues(w) {
  const answer = w.artists[0].name;
  const mask = (x) => creditsInclude(x.artist, answer);
  return {
    platform: w.platform,
    artists: w.artists.slice(1).map((a, i) => ({ rank: i + 2, name: a.name, temperature: a.temperature })),
    songs: w.songs.map((x, i) => (mask(x) ? { rank: i + 1, masked: true } : { rank: i + 1, title: x.title, artist: x.artist_guessed ? null : x.artist })),
    albums: w.albums.map((x, i) => (mask(x) ? { rank: i + 1, masked: true } : { rank: i + 1, title: x.title, artist: x.artist })),
    minutes: w.minutes,
    genre: w.genre,
  };
}

