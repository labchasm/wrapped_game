import test from "node:test";
import assert from "node:assert/strict";
import {classifyAnswers,participantBreakdown,periodFor,buildOverview} from "../lib/overview.js";
const date="2026-12-12T01:00:00Z", older="2026-12-10T01:00:00Z";
const a=(player_id,quiz_id,route="share",created_at=date)=>({player_id,quiz_id,route,created_at});
const e=(name,player_id,quiz_id,mode,visitor=player_id,created_at=date)=>({name,player_id,visitor,created_at,props:{quiz_id,mode,event_version:3}});
test("친구만, 맛보기만, 둘 다, 일반, 과거 미확정은 배타적",()=>{
 const aa=[a("f","1"),a("t","2"),a("b","3"),a("b","4"),a("g","5","game"),a("g","6"),a("u","7"),a("x","8"),a("x","9")];
 const es=[e("answer_saved","f","1","share"),e("question_answer","t","2","taste"),e("answer_saved","b","3","share"),e("answer_saved","b","4","taste"),e("answer_saved","x","8","share")];
 assert.deepEqual(participantBreakdown(classifyAnswers(aa,es)),{friendOnly:1,tasteOnly:1,both:1,general:1,unknown:2,total:6});
});
test("KST 날짜 및 전체 기간",()=>{const now=new Date(date);const p=periodFor({range:"1",now});assert.equal(p.min,Date.parse("2026-12-11T15:00:00Z"));assert.equal(p.max,Date.parse("2026-12-12T15:00:00Z"));assert.equal(periodFor({range:"all",now}).min,-Infinity)});
test("기간별 답변 및 현재 공급 분리",()=>{const visit={...e("visit","f",null,null),path:"/"};const d=buildOverview({events:[visit,e("answer_saved","f","1","share"),e("answer_saved","t","2","taste","t",older)],answers:[a("f","1"),a("t","2","share",older)],quizzes:[{id:"1",player_id:"maker",playable:true,created_at:older}],games:[],submissions:[],member:new Set(),first:new Map([["f",visit]]),range:"1",now:new Date(date)});assert.equal(d.summary.participants,1);assert.equal(d.part.friendOnly,1);assert.equal(d.supply.playable,1);assert.equal(d.summary.makers,0);assert.equal(d.daily.length,1);assert.equal(d.summary.playedRate,100)});
