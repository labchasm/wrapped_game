// AI(OpenAI API): 결산 이미지 읽기, 오답 후보 만들기
import OpenAI from "openai";
import sharp from "sharp";

export const hasAI = () => !!process.env.OPENAI_API_KEY;
// 모델은 Vercel 환경변수 OPENAI_MODEL 로 바꿀 수 있음 (예: gpt-6.1-terra 로 비용 절감)
const MODEL = () => process.env.OPENAI_MODEL || "gpt-6.1-sol";
let client;
const ai = () => (client ??= new OpenAI());

export class UserFacingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function askJSON(content, schema, effort = "low") {
  let res;
  try {
    res = await ai().responses.create({
      model: MODEL(),
      max_output_tokens: 16000,
      reasoning: { effort },
      // 선택: OPENAI_SERVICE_TIER=fast 면 OpenAI Fast mode (최대 2.5배 빠름, 요금 2배)
      ...(process.env.OPENAI_SERVICE_TIER ? { service_tier: process.env.OPENAI_SERVICE_TIER } : {}),
      text: { format: { type: "json_schema", name: "result", strict: true, schema } },
      input: [{ role: "user", content }],
    });
  } catch (e) {
    if (e instanceof OpenAI.RateLimitError) throw new UserFacingError(429, "지금 참여자가 많아요. 잠시 후 다시 시도해 주세요.");
    if (e instanceof OpenAI.APIConnectionError) throw new UserFacingError(503, "이미지 인식 서버에 연결하지 못했어요. 다시 시도해 주세요.");
    throw e;
  }
  const parts = (res.output || []).flatMap((o) => (o.type === "message" ? o.content : []));
  if (parts.some((p) => p.type === "refusal")) throw new UserFacingError(422, "이 이미지는 읽을 수 없었어요. 직접 입력해 주세요.");
  const text = res.output_text;
  if (!text || res.status === "incomplete") throw new UserFacingError(502, "인식 결과가 비어 있어요. 다시 시도해 주세요.");
  return JSON.parse(text);
}

// ---------- 1) 결산 이미지 읽기 ----------
const BOX = {
  type: "object", additionalProperties: false, required: ["x0", "y0", "x1", "y1"],
  properties: { x0: { type: "integer" }, y0: { type: "integer" }, x1: { type: "integer" }, y1: { type: "integer" } },
};
const READ_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["is_wrapped", "platform", "minutes", "genre", "artists", "songs", "albums", "top_artist_name_boxes", "top_artist_image_boxes"],
  properties: {
    is_wrapped: { type: "boolean" },
    platform: { type: "string", enum: ["Spotify", "Apple Music", "Melon", "YouTube Music", "unknown"] },
    minutes: { type: ["integer", "null"] },
    genre: { type: ["string", "null"] },
    artists: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["name", "temperature"],
        properties: { name: { type: "string" }, temperature: { type: ["integer", "null"] } },
      },
    },
    songs: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["title", "artist", "artist_guessed"],
        properties: { title: { type: "string" }, artist: { type: ["string", "null"] }, artist_guessed: { type: "boolean" } },
      },
    },
    albums: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["title", "artist"],
        properties: { title: { type: "string" }, artist: { type: ["string", "null"] } },
      },
    },
    top_artist_name_boxes: { type: "array", items: BOX },
    top_artist_image_boxes: { type: "array", items: BOX },
  },
};

const READ_PROMPT = `This image should be a 2026 year-end music recap screenshot from Spotify Wrapped (summary card), Apple Music Replay (main summary), Melon MY RECORD ("나의 최애 아티스트 TOP5" card), or YouTube Music Recap (the top artists screen, "가장 즐겨 들은 아티스트" / "Top artists").
Fill the JSON fields from what is visible.
- is_wrapped: false if the image is not one of these recap screens.
- platform: which service the screen is from.
- minutes: total listening minutes as a plain integer (no commas), or null if not shown.
- genre: the top genre if shown, otherwise null.
- artists: top artists in rank order (at most 5). On YouTube Music the #1 artist is the big card in the middle and #2~#5 are the list below it. Copy names exactly as written (keep Korean, Japanese, parentheses etc.). temperature: Melon's degree value next to the artist as an integer (98° -> 98), otherwise null.
- songs: top songs in rank order (at most 5). YouTube Music's top artists screen has no song list: leave songs empty. If a YouTube Music screen shows top songs ("즐겨 들은 노래") instead of top artists, leave artists empty. artist: the performing artist as written on screen, with artist_guessed=false. Spotify's summary card shows song titles without artists: in that case give your best knowledge of who performs that song, preferring artists from this person's own top-artist list, and set artist_guessed=true; use null if you are not reasonably sure.
- albums: top albums in rank order (Apple Music only, at most 5), with the artist as written, or null.
- Leave a list empty if it is not on screen. Never invent titles or names that are not visible.
- top_artist_name_boxes: pixel boxes (x0,y0 = top-left, x1,y1 = bottom-right, in this image's pixels) around EVERY place where the #1 artist's name is written: in the top-artist list, and also under or next to song/album titles, in headings, anywhere. Box only the artist-name text, tightly. Do NOT box song or album titles: if a line reads "Song - Artist", box only the artist part. Include the rank number "1" next to the name only if it is on the same line right before it. Do not box a different artist whose name only contains the #1 name (e.g. #1 "A2O" and #2 "A2O LITE").
- top_artist_image_boxes: pixel boxes around every picture that shows the #1 artist (artist photo, the big image on Spotify's card, the round thumbnail on Melon, the big #1 card picture on YouTube Music), and the cover art of the #1 artist's songs or albums. Empty if none.`;

// 이미지 크기: OpenAI 가 줄이지 않는 크기(긴 변 2048px, 32px 칸 2500개 이하)로 미리 맞춤 → 돌려받은 픽셀 좌표가 이 크기 기준이 됨
const MAX_EDGE = 2048, MAX_PATCHES = 2500;
function fitSize(w, h) {
  const fits = (a, b) => a <= MAX_EDGE && b <= MAX_EDGE && Math.ceil(a / 32) * Math.ceil(b / 32) <= MAX_PATCHES;
  if (fits(w, h)) return [w, h];
  let lo = 1, hi = w;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (fits(mid, Math.max(1, Math.round((mid * h) / w)))) lo = mid;
    else hi = mid;
  }
  return [lo, Math.max(1, Math.round((lo * h) / w))];
}

// AI가 준 픽셀 상자 → 이미지 비율(0~1) 상자. 이상한 상자는 버림
function cleanBoxes(list, W, H, maxArea) {
  return (list || [])
    .map((b) => {
      const x0 = Math.max(0, Math.min(W, Math.min(b.x0, b.x1))), x1 = Math.max(0, Math.min(W, Math.max(b.x0, b.x1)));
      const y0 = Math.max(0, Math.min(H, Math.min(b.y0, b.y1))), y1 = Math.max(0, Math.min(H, Math.max(b.y0, b.y1)));
      return { x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H };
    })
    .filter((b) => b.w > 0.005 && b.h > 0.003 && b.w * b.h < maxArea)
    .slice(0, 12);
}

const cut = (s, n = 80) => (typeof s === "string" ? s.trim().slice(0, n) : "");

export function cleanExtract(v) {
  const m = Number(v?.minutes);
  const t = (x) => (Number.isFinite(Number(x)) && x !== null && x !== "" ? Math.round(Number(x)) : null);
  return {
    platform: ["Spotify", "Apple Music", "Melon", "YouTube Music"].includes(v?.platform) ? v.platform : "Spotify",
    minutes: Number.isFinite(m) && m > 0 && m < 600000 ? Math.round(m) : null,
    genre: cut(v?.genre || "", 40) || null,
    artists: (v?.artists || []).map((a) => ({ name: cut(a?.name), temperature: t(a?.temperature) })).filter((a) => a.name).slice(0, 5),
    songs: (v?.songs || [])
      .map((s) => ({ title: cut(s?.title), artist: cut(s?.artist || "") || null, artist_guessed: !!s?.artist_guessed }))
      .filter((s) => s.title).slice(0, 5),
    albums: (v?.albums || []).map((s) => ({ title: cut(s?.title), artist: cut(s?.artist || "") || null })).filter((s) => s.title).slice(0, 5),
  };
}

// 반환: 정리된 결산 + boxes(1위 아티스트 이름·사진 위치, 이미지 비율)
export async function readWrappedImage(buf) {
  const img = sharp(buf).rotate();
  const meta = await img.metadata();
  const [W, H] = fitSize(meta.autoOrient?.width || meta.width, meta.autoOrient?.height || meta.height);
  const jpeg = await img.resize({ width: W, height: H, fit: "fill" }).jpeg({ quality: 90 }).toBuffer();
  const v = await askJSON(
    [
      { type: "input_image", image_url: `data:image/jpeg;base64,${jpeg.toString("base64")}`, detail: "original" },
      { type: "input_text", text: `${READ_PROMPT}\nThe image is ${W}x${H} pixels.` },
    ],
    READ_SCHEMA
  );
  if (!v.is_wrapped || v.platform === "unknown") {
    throw new UserFacingError(422, "연말 결산 화면을 찾지 못했어요. 안내된 화면을 캡처해서 올려주세요.");
  }
  const d = cleanExtract(v);
  if (d.artists.length < 3) {
    throw new UserFacingError(422, d.platform === "Melon"
      ? "멜론은 ‘나의 최애 아티스트 TOP5’ 카드를 올려주세요."
      : d.platform === "YouTube Music"
        ? "유튜브 뮤직은 ‘가장 즐겨 들은 아티스트’ 화면을 올려주세요."
        : "1~3위 아티스트가 보이는 화면이 필요해요.");
  }
  const boxes = { names: cleanBoxes(v.top_artist_name_boxes, W, H, 0.08), images: cleanBoxes(v.top_artist_image_boxes, W, H, 0.5) };
  return { data: d, boxes };
}

// ---------- 2) 오답 후보 ----------
const SIMILAR_SCHEMA = {
  type: "object", additionalProperties: false, required: ["candidates"],
  properties: { candidates: { type: "array", items: { type: "string" } } },
};

export async function similarArtists({ answer, others, genre, platform }) {
  const prompt = `We are making a multiple-choice music quiz: "Who was this listener's #1 most-played artist of 2026?"
The real answer is: ${answer}
This listener's other top artists (already shown as hints, so they cannot be options): ${others.join(", ") || "(none)"}
${genre ? `Their top genre: ${genre}\n` : ""}Platform: ${platform}

List 8 real artists who would make convincing wrong options: similar genre, scene, era and popularity to "${answer}", and plausible for someone whose other favourites are the ones above. Mix obvious look-alikes with a couple of trickier ones.
Rules: real, currently findable on Apple Music; not "${answer}" or any hint artist; not a member, sub-unit or alias of them; write each name the way it is usually written on Korean music services (Korean name for Korean artists, original name otherwise).`;
  const v = await askJSON([{ type: "input_text", text: prompt }], SIMILAR_SCHEMA, "low");
  return (v.candidates || []).map((c) => cut(c)).filter(Boolean).slice(0, 12);
}
