import { route, currentPlayer } from "@/lib/http";
import { selectOne, select, insert } from "@/lib/store";
import { publicQuiz } from "@/lib/quiz";
import { renderStory } from "@/lib/story-render";
import { validId } from "@/lib/analytics";
import { t } from "@/lib/i18n";
import { deviceInfo } from "@/lib/device";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=20;
const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
export const GET=route(async(req,{params})=>{
  const {id}=await params;
  const query=new URL(req.url).searchParams;
  const lang=query.get("lang")==="en"?"en":"ko";
  const download=query.get("download")==="1";
  const attempt=validId(query.get("attempt"));
  const log=async(name,status)=>{
    if(!download||!attempt)return;
    try{
      const [player,device]=await Promise.all([currentPlayer(),deviceInfo()]);
      // Native download managers can drop cookies: do not infer identity.
      await insert("events",{player_id:player?.id||null,visitor:null,name,path:"/me",props:{event_version:3,quiz_id:validId(id),attempt_id:attempt,status,device:device.label,result:status===200?"ok":"failed"},device_key:device.key});
    }catch{}
  };
  const error=async(status,message)=>{await log("story_download_error",status);return new Response(message,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}})};
  if(!validId(id))return error(404,t(lang,"err_quiz_404"));
  try{
    const q=await selectOne("quizzes",{id});
    if(!q)return error(404,t(lang,"err_quiz_404"));
    const options=await select("quiz_options",{quiz_id:id});
    const png=await renderStory(publicQuiz(q,options),{lang});
    if(download)await log("story_download_response",200);
    return new Response(new Uint8Array(png),{headers:{...headers,"Content-Type":"image/png","Content-Length":String(png.length),"Content-Disposition":download?'attachment; filename="guess-my-no1.png"':'inline; filename="guess-my-no1.png"'}});
  }catch{return error(503,t(lang,"err_story_download"))}
});
