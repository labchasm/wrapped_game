// Route Handler 공통: 쿠키로 플레이어 찾기, 에러 응답
import { cookies } from "next/headers";
import { COOKIE, createPlayer, findPlayer } from "./game.js";
import { UserFacingError } from "./claude.js";
import { deviceInfo } from "./device.js";

const ONE_YEAR = 60 * 60 * 24 * 365;

export async function currentPlayer() {
  const jar = await cookies();
  return findPlayer(jar.get(COOKIE)?.value);
}

export async function rememberPlayer(player) {
  const jar = await cookies();
  jar.set(COOKIE, player.secret, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: ONE_YEAR, path: "/" });
}

export async function currentOrNewPlayer(opts) {
  const found = await currentPlayer();
  if (found) return found;
  const d = await deviceInfo();
  const p = await createPlayer({ ...opts, deviceKey: d.key, device: d.label });
  await rememberPlayer(p);
  return p;
}

export const json = (data, status = 200) => Response.json(data, { status });

export function route(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof UserFacingError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "문제가 생겼어요. 잠시 후 다시 시도해 주세요." }, 500);
    }
  };
}

export async function readJSON(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
