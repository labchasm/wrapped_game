// 브라우저용 행동 기록 도우미. 실패해도 화면에는 영향 없음
const VISITOR = "wg_v";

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
  const body = JSON.stringify({ name, props, path: location.pathname, visitor: visitor() });
  try {
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return;
  } catch {}
  fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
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
