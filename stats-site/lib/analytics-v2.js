// 순수 집계 함수. DB 쓰기 없음. 기존 기록과 v2 측정 범위 구분.
const pct=(a,b)=>b?Math.round(1000*a/b)/10:null;
const people=rows=>new Set(rows.map(e=>e.visitor).filter(Boolean));
const uniq=(rows,key)=>[...new Map(rows.filter(e=>key(e)).map(e=>[key(e),e])).values()];
const countBy=(rows,key)=>Object.entries(rows.reduce((a,e)=>{const k=key(e);if(k)a[k]=(a[k]||0)+1;return a},Object.create(null))).map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
const ms=rows=>rows.map(e=>e.props?.duration_ms).filter(n=>Number.isFinite(n)&&n>=0).sort((a,b)=>a-b);
const quantile=(a,q)=>a.length?Math.round(a[Math.max(0,Math.ceil(a.length*q)-1)]/100)/10:null;
const CHANNELS=[["kakao","카카오톡"],["story","인스타 스토리"],["x","X"],["threads","스레드"],["copy","링크 복사"]];
export function channelOf(p={}){
 const s=String(p.utm_source||"").toLowerCase(),m=String(p.utm_medium||"").toLowerCase(),ref=String(p.ref||"").toLowerCase(),device=String(p.device||"");
 const aliases={ig:"instagram",twitter:"x",youtube:"youtube",tiktok:"tiktok",facebook:"facebook",kakaotalk:"kakao",link:"copy"};
 const src=Object.hasOwn(aliases,s)?aliases[s]:s;
 const labels={instagram:"인스타그램",kakao:"카카오톡",x:"X(트위터)",threads:"스레드",youtube:"유튜브",tiktok:"틱톡",facebook:"페이스북",naver:"네이버",google:"구글"};
 const ig={story:"스토리",bio:"프로필 링크",post:"게시물",reel:"릴스",dm:"DM",ad:"광고"};
 if(m==="share")return {group:"친구 공유",channel:src,label:"친구 공유 · "+(CHANNELS.find(([k])=>k===src)?.[1]||"기타"),confidence:"UTM"};
 if(src&&Object.hasOwn(labels,src)&&((src==="instagram"&&Object.hasOwn(ig,m))||["social","official","campaign","email","ad","cpc"].includes(m)))return {group:"공식 홍보(태그)",channel:src,label:labels[src]+(src==="instagram"&&Object.hasOwn(ig,m)?" · "+ig[m]:" · 홍보"),confidence:"UTM"};
 if(src)return {group:"기타 태그",channel:src,label:(Object.hasOwn(labels,src)?labels[src]:"기타")+" · 태그 유입",confidence:"UTM"};
 const match=[[/instagram/,"인스타그램"],[/kakao/,"카카오톡"],[/(^|\.)t\.co$|twitter|(^|\.)x\.com$/,"X(트위터)"],[/threads/,"스레드"],[/google/,"구글"],[/naver/,"네이버"],[/youtube|youtu\.be/,"유튜브"],[/tiktok/,"틱톡"],[/facebook|fb\.com/,"페이스북"]].find(([re])=>re.test(ref));
 if(ref)return {group:"외부 유입",label:match?match[1]+" · 외부 링크":"기타 외부 사이트",confidence:"referrer"};
 const app=[[/인스타 앱/,"인스타그램"],[/카카오톡 앱/,"카카오톡"],[/스레드 앱/,"스레드"],[/페이스북 앱/,"페이스북"],[/네이버 앱/,"네이버"]].find(([re])=>re.test(device));
 if(app)return {group:"추정 유입",label:app[1]+" · 앱 안에서 열림",confidence:"device"};
 return {group:"확인 불가",label:"직접·출처 없음",confidence:"unknown"};
}
export function excludeInternal(rawEvents,players,quizzes){
 const member=new Set([...players.filter(p=>p.is_member).map(p=>p.id),...quizzes.filter(q=>q.is_member).map(q=>q.player_id)].filter(Boolean));
 const internalVisitors=new Set(rawEvents.filter(e=>member.has(e.player_id)).map(e=>e.visitor).filter(Boolean));
 return {member,events:rawEvents.filter(e=>e.path!=="/deploy-check"&&!member.has(e.player_id)&&!internalVisitors.has(e.visitor)).map(e=>({...e,path:e.path?.startsWith("/r/")?"/r/[redacted]":e.path}))};
}
export function buildAnalytics({events,first,visitorMade,quizzes}){
 const by=n=>events.filter(e=>e.name===n);
 const v2=events.filter(e=>e.props?.event_version===2);
 const coverage=v2.length?v2[0].created_at:null;
 const firstRows=[...first.values()];
 const rows=firstRows.map(e=>({...channelOf(e.props),visitor:e.visitor,made:visitorMade(e.visitor),campaign:/^[a-zA-Z0-9_-]{1,64}$/.test(e.props?.utm_campaign||"")?e.props.utm_campaign:""}));
 const summarize=(key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!k)continue;const x=m.get(k)||{name:k,count:0,made:0};x.count++;if(r.made)x.made++;m.set(k,x)}return [...m.values()].sort((a,b)=>b.count-a.count)};
 const sourceGroups=summarize(r=>r.group),campaigns=summarize(r=>r.campaign&&r.confidence==="UTM"?r.label+" · "+r.campaign:"");
 const shareRows=CHANNELS.map(([channel,name])=>{
  const to=channel==="copy"?"link":channel;
  const results=by(channel==="story"?"story_make":"share_click").filter(e=>channel==="story"||e.props?.to===to);
  const attempts=by("share_attempt").filter(e=>e.props?.to===to);
  const linked=new Set(attempts.map(e=>e.props?.attempt_id).filter(Boolean));
  const uniqueAttempts=uniq(attempts,e=>e.props?.attempt_id);
  const n=uniqueAttempts.length+attempts.filter(e=>!e.props?.attempt_id).length+results.filter(e=>!linked.has(e.props?.attempt_id)).length;
  const incoming=rows.filter(r=>r.group==="친구 공유"&&r.channel===channel);
  const v=incoming.length, made=incoming.filter(r=>r.made).length;
  const detail=countBy(results,e=>e.props?.result||"unknown");
  return {channel,name,attempts:n,people:people([...results,...attempts]).size,visitors:v,made,conversion:pct(made,v),detail};
 });
 const storyDelivery={requests:by("story_download_request").length,responses:by("story_download_response").length,errors:by("story_download_error").length,shareResults:countBy(by("story_share_result"),e=>e.props?.result||"unknown"),linkCopies:countBy(by("story_link_copy"),e=>e.props?.result||"unknown"),devices:countBy(by("story_download_request"),e=>e.props?.device||"미확인")};
 const extracts=["Spotify","Apple Music","Melon","YouTube Music"].map(name=>{
  const a=events.filter(e=>["extract_ok","extract_fail"].includes(e.name)&&e.props?.platform===name);
  const edits=by("confirm_edit_summary").filter(e=>e.props?.platform===name);
  const times=ms(a);
  return {name,attempts:a.length,ok:a.filter(e=>e.name==="extract_ok").length,timed:times.length,median:quantile(times,.5),p90:quantile(times,.9),edits:edits.length,changed:edits.filter(e=>e.props?.changed_count>0).length,topChanged:edits.filter(e=>e.props?.top_artist_changed).length};
 });
 const edits=by("confirm_edit_summary");
 const editFields=[["artists_changed","아티스트"],["songs_changed","곡"],["albums_changed","앨범"],["temperature_changed","최애 온도"],["minutes_changed","청취 시간"],["genre_changed","장르"],["platform_changed","플랫폼"]].map(([k,name])=>({name,count:edits.filter(e=>e.props?.[k]).length}));
 const view=uniq(by("question_view"),e=>e.props?.attempt_id),answer=uniq(by("question_answer"),e=>e.props?.attempt_id);
 const viewById=new Map(view.map(e=>[e.props.attempt_id,e]));
 const matched=answer.filter(e=>{const v=viewById.get(e.props.attempt_id);return v&&v.visitor===e.visitor&&v.props.quiz_id===e.props.quiz_id&&v.props.mode===e.props.mode&&v.props.position===e.props.position&&v.props.format===e.props.format&&v.props.platform===e.props.platform});
 const positions=Array.from({length:5},(_,i)=>{const pos=i+1;const shown=view.filter(e=>e.props?.mode==="first"&&e.props?.position===pos);const answered=matched.filter(e=>e.props?.mode==="first"&&e.props?.position===pos);const v=people(shown),a=people(answered.filter(e=>v.has(e.visitor)));return {name:pos+"번",shown:v.size,answered:a.size,rate:pct(a.size,v.size)}});
 const compare=(field,values)=>values.map(name=>{const v=view.filter(e=>e.props?.[field]===name),a=matched.filter(e=>e.props?.[field]===name);return {name,shown:v.length,answered:a.length,correct:a.filter(e=>e.props?.correct).length,rate:pct(a.filter(e=>e.props?.correct).length,a.length),response:pct(a.length,v.length),median:quantile(ms(a),.5)}});
 const mode=compare("mode",["first","extra","share","taste"]),format=compare("format",["photo","text"]),platform=compare("platform",["Spotify","Apple Music","Melon","YouTube Music"]);
 const fromV2=firstRows.filter(e=>e.props?.event_version===2);
 const byVisitor=new Map();for(const e of events)if(e.visitor){if(!byVisitor.has(e.visitor))byVisitor.set(e.visitor,[]);byVisitor.get(e.visitor).push(e)}
 // 시간 순서가 있는 방문자 코호트. 새 이벤트가 없던 과거 방문은 분모에 섞지 않음.
 const funnel=(cohort,stages)=>stages.map(([name,steps],i)=>{
  const count=cohort.filter(f=>{let cursor=Date.parse(f.created_at);for(let j=0;j<=i;j++){const hit=(byVisitor.get(f.visitor)||[]).find(e=>Date.parse(e.created_at)>=cursor&&stages[j][1](e));if(!hit)return false;cursor=Date.parse(hit.created_at)}return true}).length;
  return {name,count};
 });
 const home=fromV2.filter(e=>e.path==="/"),friend=fromV2.filter(e=>e.path?.startsWith("/q/"));
 const uploadStages=[["결산 등록",e=>e.name==="visit"&&e.path==="/upload"],["사진 선택 또는 직접 입력",e=>["upload_pick","manual_input"].includes(e.name)],["확인 화면",e=>e.name==="visit"&&e.path==="/confirm"],["퀴즈 생성",e=>e.name==="quiz_create_result"&&e.props?.result==="ok"],["첫 문제 응답",e=>e.name==="question_answer"&&e.props?.mode==="first"],["결과 확인",e=>e.name==="result_view"],["내 퀴즈 확인",e=>e.name==="my_quiz_view"],["공유 시도",e=>e.name==="share_attempt"]];
 const homeFunnel=[{name:"홈 최초 방문",count:home.length},...funnel(home,uploadStages)];
 const friendFunnel=[{name:"친구 링크 최초 방문",count:friend.length},...funnel(friend,[["문제 표시",e=>e.name==="question_view"&&e.props?.mode==="share"],["문제 응답",e=>e.name==="question_answer"&&e.props?.mode==="share"],...uploadStages])];
 const tasteStarts=people(by("taste_start").filter(e=>e.props?.event_version===2)),tasteDone=people(by("taste_complete"));
 const taste={starts:tasteStarts.size,done:[...tasteDone].filter(v=>tasteStarts.has(v)).length,answered:people(by("question_answer").filter(e=>e.props?.mode==="taste")).size};
 const quality={errors:countBy(by("question_error"),e=>e.props?.mode||"unknown"),empty:countBy(by("question_empty"),e=>e.props?.mode||"unknown"),submit:countBy(by("quiz_create_result"),e=>e.props?.reason||e.props?.result||"unknown"),restore:countBy(by("restore_result"),e=>e.props?.result||"unknown"),zoom:countBy(by("image_zoom"),e=>e.props?.mode||"unknown"),preview:people(by("quiz_preview_open")).size,formatChanges:countBy(by("quiz_format_change").filter(e=>e.props?.previous!==e.props?.current),e=>e.props?.previous+" → "+e.props?.current),myQuiz:people(by("my_quiz_view")).size,result:people(by("result_view")).size};
 const makerIds=new Set(quizzes.map(q=>q.player_id)),newViaQuiz=firstRows.filter(e=>e.path?.startsWith("/q/")&&visitorMade(e.visitor)).length;
 return {coverage,sourceGroups,campaigns,shareRows,storyDelivery,extracts,editFields,editCount:edits.length,positions,mode,format,platform,homeFunnel,friendFunnel,taste,quality,viral:{makers:makerIds.size,newViaQuiz,ratio:makerIds.size?Math.round(100*newViaQuiz/makerIds.size)/100:null},diagnostic:{v2Events:v2.length,unmatchedAnswers:answer.length-matched.length,missingVisitor:events.filter(e=>!e.visitor).length}};
}
