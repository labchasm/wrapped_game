import { t } from "../../lib/i18n.js";
// 공유와 저장은 독립적인 동작. 다운로드 완료를 추정하지 않음.
export const STORY_FILENAME="guess-my-no1.png";
export function storyImageUrl(id,download=false,attempt,lang="ko"){
  const url="/api/story/"+encodeURIComponent(id);
  const q=new URLSearchParams();
  if(download){q.set("download","1");if(attempt)q.set("attempt",attempt)}
  if(lang==="en")q.set("lang","en");
  return url+(q.size?"?"+q:"");
}
export function isRestrictedBrowser(ua=""){
  return /KAKAOTALK|Instagram|FBAN|FBAV|Threads|NAVER|Line\/|; wv\)|Twitter/i.test(ua);
}
export async function loadStoryImage(id,signal,fetcher=fetch,lang="ko"){
  const r=await fetcher(storyImageUrl(id,false,undefined,lang),{cache:"no-store",signal});
  if(!r.ok||!r.headers.get("content-type")?.startsWith("image/png"))throw new Error("story image unavailable");
  const blob=await r.blob();
  if(!blob.size||blob.type!=="image/png")throw new Error("story image empty");
  return blob;
}
export async function copyStoryLink(url,nav=navigator){
  try{if(!nav.clipboard?.writeText)return false;await nav.clipboard.writeText(url);return true}catch{return false}
}
// 링크 복사와 파일 공유를 원래 클릭 안에서 즉시 호출. 이미지 생성이나 await로 클릭 권한을 잃지 않음.
export async function sharePreparedStory(blob,url,nav=navigator){
  const copying=copyStoryLink(url,nav);
  let result="unavailable";
  try{
    if(!blob)result="not_ready";
    else if(!isRestrictedBrowser(nav.userAgent)&&typeof nav.share==="function"&&typeof nav.canShare==="function"){
      const file=new File([blob],STORY_FILENAME,{type:"image/png"});
      const payload={files:[file]};
      if(nav.canShare(payload)){
        try{await nav.share(payload);result="shared"}catch(e){result=e?.name==="AbortError"?"cancelled":"failed"}
      }
    }
  }catch{result="failed"}
  return {result,copied:await copying};
}
export function storyNote({result,copied},lang="ko"){
 const link=t(lang,copied?"sh_copied":"st_copy_missing");
 return link+" "+t(lang,result==="shared"?"st_share_done":result==="cancelled"?"st_share_cancel":"st_share_manual");
}
