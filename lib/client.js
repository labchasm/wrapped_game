// 브라우저용 fetch 도우미
export async function api(path, { method = "GET", body, form } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: form || (body ? JSON.stringify(body) : undefined),
    cache: "no-store",
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  return { ok: res.ok, status: res.status, data };
}

export const PLATFORM_LABEL = { Spotify: "Spotify", "Apple Music": "Apple Music", Melon: "Melon", "YouTube Music": "YouTube Music" };
export const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("ko-KR"));
