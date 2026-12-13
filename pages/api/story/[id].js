// Pages API의 Buffer 응답은 Content-Length를 보존한다.
// App Router는 보안 변경으로 Content-Length를 제거하므로 파일 전송만 이 경로를 사용한다.
import { selectOne, select, insert } from "../../../lib/store.js";
import { publicQuiz } from "../../../lib/quiz.js";
import { renderStory } from "../../../lib/story-render.js";
import { validId } from "../../../lib/analytics.js";
import { deviceInfoFromHeaders } from "../../../lib/device.js";
import { findPlayer, COOKIE } from "../../../lib/game.js";
import { t } from "../../../lib/i18n.js";

export const config={api:{bodyParser:false,responseLimit:"4mb"},maxDuration:20};
export default async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  if(req.method!=="GET"&&req.method!=="HEAD"){
    res.setHeader("Allow","GET, HEAD");
    return res.status(405).end();
  }
  const id=validId(req.query.id);
  const lang=req.query.lang==="en"?"en":"ko";
  const download=req.query.download==="1";
  const attempt=validId(req.query.attempt);
  const log=async(name,status)=>{
    if(req.method!=="GET"||!download||!attempt)return;
    try{
      const player=await findPlayer(req.cookies[COOKIE]);
      const device=deviceInfoFromHeaders(new Headers(req.headers));
      await insert("events",{player_id:player?.id||null,visitor:null,name,path:"/me",props:{event_version:3,quiz_id:id,attempt_id:attempt,status,device:device.label,result:status===200?"ok":"failed"},device_key:device.key});
    }catch{}
  };
  const error=async(status,key)=>{
    await log("story_download_error",status);
    res.setHeader("Content-Type","text/plain; charset=utf-8");
    return res.status(status).send(t(lang,key));
  };
  if(!id)return error(404,"err_quiz_404");
  try{
    const q=await selectOne("quizzes",{id});
    if(!q)return error(404,"err_quiz_404");
    const options=await select("quiz_options",{quiz_id:id});
    const png=await renderStory(publicQuiz(q,options),{lang});
    res.setHeader("Content-Type","image/png");
    res.setHeader("Content-Length",String(png.length));
    res.setHeader("Content-Disposition",download?'attachment; filename="guess-my-no1.png"':'inline; filename="guess-my-no1.png"');
    if(req.method==="HEAD")return res.status(200).end();
    if(download)await log("story_download_response",200);
    return res.status(200).send(png);
  }catch{return error(503,"err_story_download")}
}
