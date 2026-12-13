// 공유와 저장은 독립적인 동작. 다운로드 완료를 추정하지 않음.
export const STORY_FILENAME="guess-my-no1.png";
export function storyImageUrl(id,download=false,attempt){
  const url="/api/story/"+encodeURIComponent(id);
  if(!download)return url;
  return url+"?download=1"+(attempt?"&attempt="+encodeURIComponent(attempt):"");
}
export function isRestrictedBrowser(ua=""){
  return /KAKAOTALK|Instagram|FBAN|FBAV|Threads|NAVER|Line\/|; wv\)|Twitter/i.test(ua);
}
export async function loadStoryImage(id,signal,fetcher=fetch){
  const r=await fetcher(storyImageUrl(id),{cache:"no-store",signal});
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
export function storyNote({result,copied}){
  const link=copied?"퀴즈 링크를 복사했어요!":"링크를 복사하지 못했어요. 아래 링크 복사 버튼을 이용해 주세요.";
  if(result==="shared")return link+" 인스타 스토리에 링크 스티커를 붙여 주세요.";
  if(result==="cancelled")return link+" 아래 이미지 저장 버튼도 이용할 수 있어요.";
  return link+" 아래 이미지를 저장해 스토리에 올려 주세요.";
}
