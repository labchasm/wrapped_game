import { analyticsPath, cleanAnalyticsProps } from "./analytics.js";

const paths = new Set(["/", "/upload", "/confirm", "/play", "/result", "/me", "/taste"]);
const pageTitles = {
  "/": "홈",
  "/upload": "퀴즈 만들기",
  "/confirm": "결산 입력",
  "/play": "퀴즈 풀기",
  "/result": "결과",
  "/me": "내 퀴즈",
  "/taste": "맛보기",
  "/q/[id]": "친구 퀴즈",
  "/r/[redacted]": "내 기록 이어보기",
  "/other": "기타 화면",
};
const enumValue = (value, values) => values.includes(value) ? value : undefined;
const numberValue = (value, max = 3600000) => Number.isFinite(value) && value >= 0 ? Math.min(max, Math.round(value)) : undefined;
const boolValue = value => typeof value === "boolean" ? value : undefined;

export function ga4Path(pathname) {
  const path = analyticsPath(pathname);
  if (!path) return "/other";
  if (path === "/r/[redacted]") return path;
  if (path.startsWith("/q/")) return path === "/q/[invalid]" ? path : "/q/[id]";
  return paths.has(path) ? path : "/other";
}

export function ga4PageTitle(pathname) {
  return pageTitles[ga4Path(pathname)] || pageTitles["/other"];
}

export function ga4PageLocation(locationLike) {
  const path = ga4Path(locationLike.pathname);
  const params = new URLSearchParams();
  const raw = new URLSearchParams(locationLike.search || "");
  const clean = cleanAnalyticsProps(Object.fromEntries(["utm_source", "utm_medium", "utm_campaign"].map(key => [key, raw.get(key)])));
  for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
    if (clean[key]) params.set(key, clean[key]);
  }
  const query = params.toString();
  return `${locationLike.origin}${path}${query ? `?${query}` : ""}`;
}

const common = props => {
  const p = cleanAnalyticsProps(props);
  const picked = (key, outKey = key) => p[key] !== undefined ? { [outKey]: p[key] } : {};
  return {
    ...picked("platform"), ...picked("mode"), ...picked("format"), ...picked("position"),
    ...picked("from"), ...picked("to", "channel"), ...picked("input_mode"),
    ...picked("status"), ...picked("reason"), ...picked("duration_ms"),
  };
};

export function ga4Event(name, props = {}) {
  const p = cleanAnalyticsProps(props);
  let eventName = name;
  let parameters = common(p);
  switch (name) {
    case "platform_select":
    case "extract_start":
    case "question_view":
    case "question_error":
    case "question_empty":
    case "share_attempt":
    case "taste_start":
    case "share_answer":
    case "cta_upload":
    case "follow_click":
    case "follow_impression":
    case "upload_start":
    case "quiz_format_change":
      break;
    case "extract_ok":
    case "extract_fail":
      eventName = "extract_result";
      parameters.result = name === "extract_ok" ? "success" : "failure";
      break;
    case "manual_input":
      eventName = "manual_input_start";
      break;
    case "quiz_create_result":
      eventName = "quiz_create";
      parameters.result = p.result === "ok" ? "success" : p.result === "failed" ? "failure" : enumValue(p.result, ["existing"]);
      break;
    case "question_answer":
      parameters = {
        ...parameters,
        ...(boolValue(p.correct) !== undefined ? { correct: p.correct } : {}),
        ...(numberValue(p.choice_position, 4) ? { choice_position: numberValue(p.choice_position, 4) } : {}),
        ...(numberValue(p.duration_ms) ? { duration_ms: numberValue(p.duration_ms) } : {}),
      };
      break;
    case "taste_complete":
      eventName = "game_complete";
      parameters.mode = "taste";
      if (numberValue(p.answered_count, 10000) !== undefined) parameters.answered_count = numberValue(p.answered_count, 10000);
      break;
    case "result_view":
      eventName = "game_complete";
      parameters.mode = "first";
      break;
    case "share_click":
      // Successful link copies also emit link_copy; count that success only once.
      if (p.to === "link" && p.result === "copied") return null;
      eventName = "share_result";
      parameters.result = enumValue(p.result, ["kakao", "copied", "shared", "opened", "cancelled", "failed"]);
      break;
    case "story_make":
      eventName = "share_result";
      parameters.channel = "story";
      parameters.result = enumValue(p.result, ["copied", "shared", "opened", "downloaded", "cancelled", "failed"]);
      break;
    case "link_copy":
      eventName = "share_result";
      parameters.channel = "link";
      parameters.result = "copied";
      break;
    case "restore_result":
      parameters.result = enumValue(p.result, ["ok", "failed"]);
      break;
    default:
      return null;
  }
  for (const key of Object.keys(parameters)) if (parameters[key] === undefined) delete parameters[key];
  return { name: eventName, params: parameters };
}

export function sendGA4PageView(pathname) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  const pagePath = ga4Path(pathname);
  window.gtag("event", "page_view", {
    page_path: pagePath,
    page_location: ga4PageLocation(window.location),
    page_title: ga4PageTitle(pathname),
    page_referrer: "",
  });
}

export function sendGA4Event(name, props) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  const event = ga4Event(name, props);
  if (event) window.gtag("event", event.name, event.params);
}
