"use client";
// 내 퀴즈 화면(/me) "내 퀴즈 공유하기" 동그란 아이콘 줄 (인스타 스토리 · 카카오톡 · X · 스레드 · 링크 복사)
// 보내는 건 랭킹이 아니라 내 퀴즈 링크(/q/퀴즈id)
import { useEffect, useState, useRef } from "react";
import { track, analyticsId, analyticsNow } from "@/lib/track";
import { quizFormat } from "@/lib/analytics";
import { tagShareUrl, shareIntentUrl } from "@/lib/share";
import { shareKakao, kakaoNote } from "./kakao";
import { loadStoryImage, sharePreparedStory, storyNote, storyImageUrl, copyStoryLink } from "./story";
import { useT } from "./Lang";

const ICONS = {
  story: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  ),
  link: (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
    </svg>
  ),
  kakao: (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
      <path d="M12 3.5c-5.2 0-9.4 3.3-9.4 7.4 0 2.6 1.7 4.9 4.3 6.2l-1 3.6c-.1.3.3.6.6.4l4.3-2.8c.4 0 .8.1 1.2.1 5.2 0 9.4-3.3 9.4-7.4S17.2 3.5 12 3.5z" />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
      <path d="M18.9 1.2h3.7l-8 9.2L24 22.8h-7.4l-5.8-7.6-6.6 7.6H.5l8.6-9.8L0 1.2h7.6l5.2 6.9 6.1-6.9zm-1.3 19.5h2L6.5 3.2H4.3l13.3 17.5z" />
    </svg>
  ),
  threads: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M17.5 8.2c-.9-2.6-3-3.9-5.6-3.9-4 0-6.4 3-6.4 7.7s2.4 7.7 6.5 7.7c3.4 0 5.9-2 5.9-4.9 0-2.3-1.7-3.9-4.6-3.9-2.3 0-3.7 1.1-3.7 2.6 0 1.4 1.2 2.4 2.9 2.4 2.6 0 3.9-2 3.6-5.6" />
    </svg>
  ),
};

const ITEMS = [
  { to: "story", label: "sh_story", bg: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fd5949 45%, #d6249f 60%, #285AEB 90%)", fg: "#fff" },
  { to: "kakao", label: "sh_kakao", bg: "#FEE500", fg: "#191919" },
  { to: "x", label: "X", bg: "#000", fg: "#fff", ring: true },
  { to: "threads", label: "sh_threads", bg: "#000", fg: "#fff" },
  { to: "link", label: "sh_link", bg: "#fff", fg: "var(--black)", ring: true },
];

export default function ShareRow({ quiz, url, title, description, imageUrl, from }) {
  const {t,lang}=useT();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [prepared,setPrepared]=useState(null);
  const [retry,setRetry]=useState(0);
  const [copyNeeded,setCopyNeeded]=useState(false);
  const [saveNote,setSaveNote]=useState("");
  const storyLock=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    let objectUrl="",alive=true;
    loadStoryImage(quiz.id,controller.signal,fetch,lang).then(blob=>{
      if(!alive)return;
      objectUrl=URL.createObjectURL(blob);
      setPrepared({quiz,retry,lang,blob,src:objectUrl});
    }).catch(()=>{if(alive)setPrepared({quiz,retry,lang,error:true})});
    const refresh=()=>{if(document.visibilityState==="visible")setRetry(n=>n+1)};
    document.addEventListener("visibilitychange",refresh);
    return ()=>{alive=false;controller.abort();document.removeEventListener("visibilitychange",refresh);if(objectUrl)URL.revokeObjectURL(objectUrl)};
  },[quiz,retry,lang]);
  // 출제 유형을 바꾼 뒤 이전 사진을 재사용하지 않음.
  const current=prepared?.quiz===quiz&&prepared?.retry===retry&&prepared?.lang===lang?prepared:null;
  // 어느 공유로 친구가 들어왔는지 대시보드 유입 경로에서 보이게 링크 끝에 표시를 붙임
  const tagged = (src, medium = "share") => tagShareUrl(url, src, medium);
  const go = async (to) => {
    if(to==="story"&&storyLock.current)return;
    const fields={to,from,quiz_id:quiz.id,format:quizFormat(quiz),attempt_id:analyticsId()};const started=analyticsNow();track("share_attempt",fields);
    let result = "opened";
    if (to === "story") {
      storyLock.current=true;setBusy(true);
      try{
        const r=await sharePreparedStory(current?.blob,tagged("story"));
        track("story_share_result",{...fields,result:r.result,copied:r.copied,duration_ms:analyticsNow()-started});
        track("story_link_copy",{...fields,result:r.copied?"copied":"failed"});
        track("story_make",{...fields,result:r.result==="shared"?"shared":r.result==="cancelled"?"cancelled":r.copied?"copied":"failed",copied:r.copied,duration_ms:analyticsNow()-started});
        setCopyNeeded(!r.copied);setNote(storyNote(r,lang));
      }catch{track("story_make",{...fields,result:"failed"});setCopyNeeded(true);setNote(t("st_share_fail"))}
      finally{storyLock.current=false;setBusy(false)}
      return;
    }
    if (to === "link") {
      const ok = await navigator.clipboard?.writeText(tagged("copy")).then(() => true, () => false);
      result = ok ? "copied" : "failed";
      if (ok) track("link_copy");
      setNote(t(ok ? "sh_copied" : "sh_copy_fail"));
    } else if (to === "kakao") {
      result = await shareKakao({ url: tagged("kakao"), title, description, imageUrl, lang });
      setNote(kakaoNote(result,lang));
    } else {
      // 버튼 누른 그 순간에 새 창을 열어야 팝업이 안 막힘
      const href = shareIntentUrl(to, url, title);
      window.open(href, "_blank", "noopener");
      setNote("");
    }
    track("share_click", {...fields,result,duration_ms:analyticsNow()-started});
  };
  return (
    <div className="share-row">
      <div className="share-row-items">
        {ITEMS.map((it) => (
          <button key={it.to} type="button" onClick={() => go(it.to)} aria-label={t(it.label)} disabled={it.to==="story"&&busy}>
            <span className="share-ic" style={{ background: it.bg, color: it.fg, outline: it.ring ? "1.5px solid #ccc" : undefined, outlineOffset: -1.5 }}>{ICONS[it.to]}</span>
            <span className="share-lb">{t(it.label)}</span>
          </button>
        ))}
      </div>
      {note && <p role="status" className="small" style={{ fontWeight: 700, marginTop: 14 }}>{note}</p>}
      {copyNeeded&&<div className="story-copy-fallback"><button type="button" className="btn ghost small" onClick={async()=>{const ok=await copyStoryLink(tagged("story"));track("story_link_copy",{to:"story",from,quiz_id:quiz.id,result:ok?"copied":"failed"});setCopyNeeded(!ok);setNote(t(ok?"sh_copied":"st_manual_copy"))}}>{t("st_copy_btn")}</button><input aria-label={t("st_copy_label")} readOnly value={tagged("story")} onFocus={e=>e.target.select()}/></div>}
      <p className="muted small center" style={{ marginTop: 18, marginBottom: 6 }}>{t("sh_story_label")}</p>
      <div className="story-preview">
        {current?.src ? <img src={current.src} alt={t("sh_story_alt")} /> : <div className="story-preview-empty muted small">{t(current?.error?"st_preview_error":"sh_making")}</div>}
      </div>
      <div className="story-save-actions">
        <a className="btn small" href={storyImageUrl(quiz.id,true,undefined,lang)} onClick={e=>{
          const attempt=analyticsId();
          e.currentTarget.href=storyImageUrl(quiz.id,true,attempt,lang);
          track("story_download_request",{to:"story",from,quiz_id:quiz.id,format:quizFormat(quiz),attempt_id:attempt,result:"requested"});
          setSaveNote(t("st_save_note"));
        }}>{t("st_save_btn")}</a>
        <a className="link small" href={storyImageUrl(quiz.id,false,undefined,lang)} target="_blank" rel="noreferrer">{t("st_open_btn")}</a>
        {current?.error&&<button className="link small" type="button" onClick={()=>setRetry(n=>n+1)}>{t("st_retry_btn")}</button>}
        {saveNote&&<p role="status" className="muted small">{saveNote}</p>}
      </div>
    </div>
  );
}
