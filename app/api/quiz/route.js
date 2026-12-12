// 확인한 결산 저장 + 내 퀴즈 생성 (1인 1퀴즈)
import { json, readJSON, route, currentOrNewPlayer } from "@/lib/http";
import { createSubmissionAndQuiz, sanitizeWrapped, validateWrapped } from "@/lib/quiz";
import { renderMasked } from "@/lib/maskImage";
import { sameArtist } from "@/lib/artists";
import { saveQuizImage, verifiedNames, verifyImage } from "@/lib/images";
import { insert, select, update } from "@/lib/store";
import { deviceInfo } from "@/lib/device";
import { validId } from "@/lib/analytics";

export const POST = route(async (req) => {
  const body = await readJSON(req);
  if (!body?.consentRequired) return json({ error: "필수 동의가 필요해요." }, 400);
  const wrapped = sanitizeWrapped(body.wrapped);
  const problem = validateWrapped(wrapped);
  if (problem) return json({ error: problem }, 400);
  const nickname = typeof body.nickname === "string" ? body.nickname.trim().replace(/^@+/, "").slice(0, 30) || null : null;

  const device = await deviceInfo();
  const player = await currentOrNewPlayer({ nickname });
  const existing = await select("quizzes", { player_id: player.id });
  if (existing.length) return json({ error: "이미 내 퀴즈를 만들었어요. 다시 만들려면 내 퀴즈 화면에서 삭제해 주세요.", quizId: existing[0].id }, 409);
  if (nickname && nickname !== player.nickname) await update("players", { id: player.id }, { nickname });

  const image = await maskedImage(body.image, wrapped);
  const quiz = await createSubmissionAndQuiz({
    image,
    aiNames: verifiedNames(body.extracted),
    player,
    wrapped,
    nickname,
    consentGame: !!body.consentGame,
    consentContent: !!body.consentContent,
    follower: body.follower === true,
    device,
  });
  await insert("events", {
    player_id: player.id,
    visitor: validId(body.visitor),
    name: "quiz_created",
    path: "/confirm",
    props: { event_version: 3, quiz_id: quiz.id, platform: wrapped.platform, photo: !!image, playable: quiz.playable, duplicate: !!quiz.duplicate_of, consent_game: !!body.consentGame, consent_content: !!body.consentContent, device: device.label },
    device_key: device.key,
  }).catch((e) => console.warn("event 기록 실패", e.message));
  return json({ quizId: quiz.id });
});

// 원본 사진 문제: 인식에 쓴 그 이미지·가릴 위치인지 확인 → 1위를 가린 버전만 저장. 실패하면 글자 문제로 (null)
// 확인 화면에서 1위 아티스트를 다른 사람으로 고쳤으면 가릴 위치가 맞지 않으니 글자 문제로
async function maskedImage(img, wrapped) {
  if (!img || typeof img.dataUrl !== "string") return null;
  try {
    const m = img.dataUrl.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
    if (!m) return null;
    const buf = Buffer.from(m[2], "base64");
    if (!verifyImage(buf, img.plan, img.answer, img.token)) return null;
    if (!sameArtist(img.answer, wrapped.artists[0]?.name)) return null;
    const out = await renderMasked(buf, img.plan);
    if (!out) return null;
    return { url: await saveQuizImage(out.buffer), width: out.width, height: out.height };
  } catch (e) {
    console.error("masked image failed", e);
    return null;
  }
}
