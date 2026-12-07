// 브라우저 전용: 업로드한(줄인) 결산 이미지를 확인 화면까지 들고 감.
// 페이지 이동은 같은 탭 안이라 메모리에 두고, 새로고침 대비로 sessionStorage 에도 넣어봄(용량 넘치면 생략)
let draft = null;
const KEY = "wg_image";

export function setImageDraft(d) {
  draft = d;
  try {
    if (d) sessionStorage.setItem(KEY, JSON.stringify(d));
    else sessionStorage.removeItem(KEY);
  } catch {
    sessionStorage.removeItem(KEY);
  }
}

export function getImageDraft() {
  if (draft) return draft;
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

export const blobToDataUrl = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
