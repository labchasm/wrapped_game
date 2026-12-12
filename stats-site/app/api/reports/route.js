// 신고된 문제 상세 보기(GET ?quiz=id) · 고치기(POST). 실제 일은 lib/admin.js
import { json, route } from "../../../lib/http.js";
import { checkKey } from "../../../lib/auth.js";
import { applyAction, quizDetail } from "../../../lib/admin.js";

export const GET = route(async (req) => {
  const who = checkKey(req);
  if (!who.ok) return json({ error: who.error }, who.status);
  return json(await quizDetail(new URL(req.url).searchParams.get("quiz")));
});

export const POST = route(async (req) => {
  const who = checkKey(req);
  if (!who.ok) return json({ error: who.error }, who.status);
  if (!who.canEdit) return json({ error: "이 비밀번호로는 볼 수만 있어요. 고치려면 담당자에게 말해 주세요." }, 403);
  let body = null;
  try {
    body = await req.json();
  } catch {}
  return json(await applyAction(body, who.name));
});
