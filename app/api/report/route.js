// "문제가 이상해요" 신고. 저장·자동 글자형 전환은 lib/reports.js
import { json, readJSON, route, currentPlayer } from "@/lib/http";
import { deviceInfo } from "@/lib/device";
import { reportQuiz } from "@/lib/reports";

export const POST = route(async (req) => {
  const body = await readJSON(req);
  if (typeof body?.quizId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.quizId)) return json({ error: "요청이 올바르지 않아요." }, 400);
  const [player, device] = await Promise.all([currentPlayer(), deviceInfo()]);
  const visitor = typeof body.visitor === "string" ? body.visitor.slice(0, 40) : null;
  const routeName = ["game", "share", "taste"].includes(body.route) ? body.route : "game";
  return json(await reportQuiz({ quizId: body.quizId, reason: body.reason, detail: body.detail, route: routeName, player, visitor, device }));
});
