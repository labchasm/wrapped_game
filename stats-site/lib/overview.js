import { channelOf, buildAnalytics } from "./analytics-v2.js";
const DAY=86400000;
const dateKey=t=>new Date(Date.parse(t)+9*3600000).toISOString().slice(0,10);
const validDate=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const uniq=(a,k)=>new Set(a.map(k).filter(Boolean));
const pct=(a,b)=>b?Math.round(a/b*1000)/10:null;
const median=a=>{const v=[...a].sort((x,y)=>x-y);return v.length?(v[(v.length-1)>>1]+v[v.length>>1])/2:null};
const mapPush=(m,k,v)=>{if(k)(m.get(k)||m.set(k,[]).get(k)).push(v)};
const isShare=e=>["share_attempt","share_click","story_make","link_copy"].includes(e.name);
const at=e=>Date.parse(e.created_at);
export function periodFor({range="all",from,to,now=new Date()}={}){
 const today=dateKey(now.toISOString());
 let start=null,end=today;
 if(range==="custom"&&validDate(from)&&validDate(to)&&from<=to&&to<=today&&Date.parse(to)-Date.parse(from)<=366*DAY){start=from;end=to}
 else if(["1","7","14","30"].includes(String(range)))start=new Date(Date.parse(today)-(Number(range)-1)*DAY).toISOString().slice(0,10);
 return {start,end,min:start?Date.parse(start+"T00:00:00+09:00"):-Infinity,max:Date.parse(end+"T00:00:00+09:00")+DAY,range:start?(range==="custom"?"custom":String(range)):"all"};
}
// DB answer is authoritative. Server evidence wins; historical exact nonduplicate
// client answer evidence is usable, otherwise never guess friend versus taste.
export function classifyAnswers(answers,events){
 const evidence=new Map();
 for(const e of events){
  if(!["answer_saved","question_answer"].includes(e.name)||!e.player_id||!e.props?.quiz_id)continue;
  const mode=e.props.mode;
  if(!["share","taste"].includes(mode))continue;
  const key=e.player_id+":"+e.props.quiz_id;
  const x=evidence.get(key)||{server:new Set(),client:new Set()};
  x[e.name==="answer_saved"?"server":"client"].add(mode);evidence.set(key,x);
 }
 return answers.map(a=>{
  if(a.route==="game")return {...a,mode:"general"};
  const x=evidence.get(a.player_id+":"+a.quiz_id),m=x?.server.size?x.server:x?.client;
  return {...a,mode:m?.size===1?[...m][0]:"unknown"};
 });
}
export function participantBreakdown(answers){
 const by=new Map();
 for(const a of answers){if(a.player_id)(by.get(a.player_id)||by.set(a.player_id,new Set()).get(a.player_id)).add(a.mode)}
 const out={friendOnly:0,tasteOnly:0,both:0,general:0,unknown:0,total:by.size};
 for(const modes of by.values()){
  if(modes.has("general"))out.general++;
  else if(modes.has("unknown"))out.unknown++;
  else if(modes.has("share")&&modes.has("taste"))out.both++;
  else if(modes.has("share"))out.friendOnly++;
  else if(modes.has("taste"))out.tasteOnly++;
  else out.unknown++;
 }
 return out;
}
export function buildOverview({events,answers,quizzes,games,submissions,member,first,range,from,to,now}){
 const p=periodFor({range,from,to,now});
 const within=t=>Number.isFinite(t)&&t>=p.min&&t<p.max;
 const es=events.filter(e=>within(at(e)));
 const a=classifyAnswers(answers,events).filter(e=>within(at(e)));
 const part=participantBreakdown(a);
 const visits=es.filter(e=>e.name==="visit");
 const visitors=uniq(visits,e=>e.visitor);
 const cohort=new Map([...first].filter(([,e])=>within(at(e))));
 const links=new Map(),byPlayer=new Map();
 for(const e of events){if(at(e)>=p.max||!e.visitor||!e.player_id)continue;mapPush(links,e.visitor,e.player_id);mapPush(byPlayer,e.player_id,e.visitor)}
 const has=(v,set)=> (links.get(v)||[]).some(id=>set.has(id));
 // Prefer server creation event; current retained quiz is fallback for older data.
 const creations=new Map();
 for(const q of quizzes)if(q.player_id&&within(at(q)))creations.set(q.player_id,{player_id:q.player_id,created_at:q.created_at});
 for(const e of es)if(e.name==="quiz_created"&&e.player_id)creations.set(e.player_id,e);
 const makerIds=new Set(creations.keys());
 const actorIds=uniq(a,e=>e.player_id);
 const shareEvents=es.filter(isShare);
 const sharerIds=uniq(shareEvents,e=>e.player_id);
 const activeMakers=new Set([...makerIds].filter(id=>sharerIds.has(id)));
 const visitMade=v=>has(v,makerIds);
 const visitPlayed=v=>has(v,actorIds);
 const madeVisitors=[...visitors].filter(visitMade).length;
 const playedVisitors=[...visitors].filter(visitPlayed).length;
 const gg=games.filter(g=>!member.has(g.player_id));
 const started=gg.filter(g=>within(at(g)));
 const finished=gg.filter(g=>g.done&&within(Date.parse(g.finished_at)));
 const completedCohort=started.filter(g=>g.done&&Date.parse(g.finished_at)<p.max);
 const finishIds=new Set(finished.map(g=>g.player_id));
 const counts=new Map();for(const x of a)counts.set(x.player_id,(counts.get(x.player_id)||0)+1);
 const extra=new Set(a.filter(x=>x.mode==="general"&&gg.some(g=>g.player_id===x.player_id&&g.done&&Date.parse(g.finished_at)<at(x))).map(x=>x.player_id));
 const buckets=[["1문제",1,1],["2~4문제",2,4],["5문제",5,5],["6~10문제",6,10],["11~20문제",11,20],["21문제 이상",21,Infinity]].map(([name,l,h])=>({name,count:[...counts.values()].filter(n=>n>=l&&n<=h).length}));
 const currentQuizIds=new Set(quizzes.map(q=>q.id));
 const subs=new Map(submissions.map(s=>[s.id,s]));
 const valid=quizzes.filter(q=>!q.duplicate_of&&subs.get(q.submission_id)?.consent_content===true);
 const playable=quizzes.filter(q=>q.playable);
 const supply={total:quizzes.length,playable:playable.length,excluded:quizzes.length-playable.length,duplicates:quizzes.filter(q=>q.duplicate_of).length,nonconsent:quizzes.filter(q=>subs.get(q.submission_id)?.consent_game===false).length,unverified:quizzes.filter(q=>subs.get(q.submission_id)?.raw?.review?.unverified?.length>0).length,autoText:quizzes.filter(q=>(q.image_off??q.clues?.image_off)==="reports").length,consent:quizzes.filter(q=>subs.get(q.submission_id)?.consent_content===true).length,valid:valid.length,follower:quizzes.filter(q=>subs.get(q.submission_id)?.raw?.follower===true).length};
 const scoped=buildAnalytics({events:es,first:cohort,visitorMade:visitMade,quizzes:quizzes.filter(q=>makerIds.has(q.player_id))});
 const source=new Map();
 for(const [v,e] of cohort){const k=channelOf(e.props).label,x=source.get(k)||{name:k,count:0,made:0,played:0};x.count++;if(visitMade(v))x.made++;if(visitPlayed(v))x.played++;source.set(k,x)}
 const shareAttempts=new Set(shareEvents.filter(e=>e.name==="share_attempt").map(e=>e.props?.attempt_id).filter(Boolean));
 const shareResults=new Set(shareEvents.filter(e=>["share_click","story_make"].includes(e.name)).map(e=>e.props?.attempt_id).filter(Boolean));
 const extractStarts=new Set(es.filter(e=>e.name==="extract_start").map(e=>e.props?.attempt_id).filter(Boolean));
 const extractResults=new Set(es.filter(e=>["extract_ok","extract_fail"].includes(e.name)).map(e=>e.props?.attempt_id).filter(Boolean));
 const friends=a.filter(x=>x.mode==="share"&&currentQuizIds.has(x.quiz_id));
 const friendCounts=new Map();for(const x of friends)friendCounts.set(x.quiz_id,(friendCounts.get(x.quiz_id)||0)+1);
 const friendResponse={responded:friendCounts.size,total:quizzes.length,median:median(quizzes.map(q=>friendCounts.get(q.id)||0)),answers:friends.length};
 const starts=[...cohort.values()].filter(e=>e.props?.event_version>=2);
 const byV=new Map();
 for(const e of es)if(e.visitor)mapPush(byV,e.visitor,e);
 // Add completion from authoritative record only if player maps to one browser.
 for(const g of finished){const vs=new Set(byPlayer.get(g.player_id)||[]);if(vs.size===1)mapPush(byV,[...vs][0],{name:"first_complete",created_at:g.finished_at,props:{}})}
 for(const rows of byV.values())rows.sort((x,y)=>at(x)-at(y));
 const stages=[["결산 등록 시작",e=>e.name==="visit"&&e.path==="/upload"],["결산 정보 확인",e=>e.name==="visit"&&e.path==="/confirm"],["퀴즈 생성",e=>e.name==="quiz_created"||(e.name==="quiz_create_result"&&e.props?.result==="ok")],["첫 게임 완료",e=>e.name==="first_complete"||(e.name==="answer_saved"&&e.props?.first_finished)],["내 퀴즈 확인",e=>e.name==="my_quiz_view"],["공유 시도",isShare]];
 const funnel=(rows,friend)=>{
  const steps=friend?[["친구 퀴즈 응답",e=>e.name==="share_answer"||(["answer_saved","question_answer"].includes(e.name)&&e.props?.mode==="share")],...stages]:stages;
  const counts=steps.map(()=>0);
  for(const f of rows){let cursor=at(f);for(let i=0;i<steps.length;i++){const hit=(byV.get(f.visitor)||[]).find(e=>at(e)>=cursor&&steps[i][1](e));if(!hit)break;counts[i]++;cursor=at(hit)}}
  return [{name:friend?"친구 퀴즈 최초 방문":"홈 최초 방문",count:rows.length},...steps.map(([name],i)=>({name,count:counts[i]}))];
 };
 const firstDay=p.start||[...visits,...a,...creations.values()].reduce((d,e)=>Math.min(d,at(e)||d),p.max-DAY);
 const startDate=typeof firstDay==="string"?firstDay:dateKey(new Date(firstDay).toISOString());
 const dates=new Map();for(let t=Date.parse(startDate);t<=Date.parse(p.end);t+=DAY){const date=new Date(t).toISOString().slice(0,10);dates.set(date,{date,visitors:new Set(),makers:new Set(),answers:0,shares:new Set()})}
 for(const e of visits)if(e.visitor)dates.get(dateKey(e.created_at))?.visitors.add(e.visitor);
 for(const e of creations.values())dates.get(dateKey(e.created_at))?.makers.add(e.player_id);
 for(const e of a){const d=dates.get(dateKey(e.created_at));if(d)d.answers++}
 for(const e of shareEvents)if(e.player_id)dates.get(dateKey(e.created_at))?.shares.add(e.player_id);
 const daily=[...dates.values()].map(d=>({...d,visitors:d.visitors.size,makers:d.makers.size,shares:d.shares.size}));
 const follows=es.filter(e=>e.name==="follow_click");
 const followShown=uniq(es.filter(e=>e.name==="follow_impression"),e=>e.visitor);
 const followClicked=uniq(follows,e=>e.visitor);
 return {period:{start:p.start,end:p.end,range:p.range},summary:{visitors:visitors.size,newVisitors:cohort.size,returnVisitors:[...visitors].filter(v=>!cohort.has(v)).length,participants:part.total,playedRate:pct(playedVisitors,visitors.size),makers:makerIds.size,madeRate:pct(madeVisitors,visitors.size),answers:a.length,avg:part.total?Math.round(a.length/part.total*10)/10:null,median:median([...counts.values()]),firstDone:finished.length,firstStarted:started.length,firstRate:pct(completedCohort.length,started.length),sharers:sharerIds.size,shareRate:pct(activeMakers.size,makerIds.size)},part,supply,daily,source:[...source.values()].sort((x,y)=>y.count-x.count),scoped,homeFunnel:funnel(starts.filter(e=>e.path==="/"),false),friendFunnel:funnel(starts.filter(e=>e.path?.startsWith("/q/")),true),extra:extra.size,buckets,friendResponse,follow:{clicks:follows.length,people:followClicked.size,shown:followShown.size,rate:pct([...followClicked].filter(v=>followShown.has(v)).length,followShown.size)},quality:{sharePending:[...shareAttempts].filter(id=>!shareResults.has(id)).length,extractPending:[...extractStarts].filter(id=>!extractResults.has(id)).length,unknownAnswers:a.filter(x=>x.mode==="unknown").length}};
}
