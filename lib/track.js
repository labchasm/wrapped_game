// 브라우저용 행동 기록 도우미. 실패해도 화면에는 영향 없음
import { analyticsPath, cleanAnalyticsProps } from "./analytics.js";
const VISITOR = "wg_v";
export function analyticsId(){try{return crypto.randomUUID()}catch{return undefined}}
function sessionId(){try{let v=sessionStorage.getItem("wg_session");if(!v){v=analyticsId();if(v)sessionStorage.setItem("wg_session",v)}return v}catch{return undefined}}

export function visitor() {
  try {
    let v = localStorage.getItem(VISITOR);
    if (!v) localStorage.setItem(VISITOR, (v = crypto.randomUUID()));
    return v;
  } catch {
    return null;
  }
}

export function track(name, props = {}) {
  if (typeof window === "undefined") return;
  let body;
  try { body = JSON.stringify({ name, props: cleanAnalyticsProps({...props,event_version:2,session_id:sessionId()}), path: analyticsPath(location.pathname), visitor: visitor() }); } catch { return; }
  try {
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return;
  } catch {}
  try { fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {}); } catch {}
}

// 첫 방문 때 유입 경로(인스타·카톡 등)와 utm 값을 기억해 두고 visit 에 같이 보냄
export function trackVisit() {
  const q = new URLSearchParams(location.search);
  const ref = document.referrer && !document.referrer.startsWith(location.origin) ? new URL(document.referrer).host : "";
  const props = { ref };
  for (const k of ["utm_source", "utm_medium", "utm_campaign"]) if (q.get(k)) props[k] = q.get(k);
  try {
    const first = sessionStorage.getItem("wg_src");
    if (first) Object.assign(props, { ...JSON.parse(first), ...props, ref: props.ref || JSON.parse(first).ref });
    else sessionStorage.setItem("wg_src", JSON.stringify(props));
  } catch {}
  track("visit", props);
}
