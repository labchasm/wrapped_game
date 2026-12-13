// 접속 환경 (서버 전용). 같은 사람이 다른 브라우저로 다시 올린 결산을 알아보고, 유입·기기 통계를 남기는 데 씀
// - IP 는 그대로 저장하지 않고, OS 와 묶어 해시(device_key)로만 저장
// - 인스타 앱 안 브라우저 ↔ 사파리처럼 브라우저가 달라도 같은 폰·같은 와이파이면 같은 값이 나옴
import { createHash } from "node:crypto";
import { headers } from "next/headers";

const SALT = process.env.DEVICE_SALT || "wg-2026";

function osOf(ua) {
  let m;
  if ((m = ua.match(/iPhone OS (\d+)/))) return `iOS ${m[1]}`;
  if ((m = ua.match(/iPad.*OS (\d+)/))) return `iPadOS ${m[1]}`;
  if ((m = ua.match(/Android (\d+)/))) return `Android ${m[1]}`;
  if (/Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "기타";
}

function browserOf(ua) {
  if (/Instagram/i.test(ua)) return "인스타 앱";
  if (/KAKAOTALK/i.test(ua)) return "카카오톡 앱";
  if (/FBAN|FBAV/i.test(ua)) return "페이스북 앱";
  if (/Threads|Barcelona/i.test(ua)) return "스레드 앱";
  if (/NAVER\(inapp/i.test(ua)) return "네이버 앱";
  if (/SamsungBrowser/i.test(ua)) return "삼성 인터넷";
  if (/Whale/i.test(ua)) return "웨일";
  if (/Edg\//.test(ua)) return "엣지";
  if (/CriOS|Chrome\//.test(ua)) return "크롬";
  if (/Safari\//.test(ua)) return "사파리";
  return "기타";
}

export async function deviceInfo() {
  return deviceInfoFromHeaders(await headers());
}

export function deviceInfoFromHeaders(h) {
  const ua = (h.get("user-agent") || "").slice(0, 400);
  const ip = (h.get("x-forwarded-for") || h.get("x-real-ip") || "").split(",")[0].trim();
  const os = osOf(ua);
  const browser = browserOf(ua);
  const key = ip ? createHash("sha256").update(`${SALT}|${ip}|${os}`).digest("hex").slice(0, 24) : null;
  return { key, os, browser, label: `${os} · ${browser}`, country: h.get("x-vercel-ip-country") || null };
}
