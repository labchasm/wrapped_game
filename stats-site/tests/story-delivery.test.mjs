import test from "node:test";
import assert from "node:assert/strict";
import {buildAnalytics} from "../lib/analytics-v2.js";
test("스토리 저장 이벤트는 공유 시도와 별도로 집계",()=>{
 const event=(name,props)=>({name,props,visitor:"v",created_at:"2026-12-13T00:00:00Z"});
 const events=[event("share_attempt",{to:"story",attempt_id:"a"}),event("story_make",{to:"story",attempt_id:"a",result:"copied"}),event("story_share_result",{result:"unavailable"}),event("story_link_copy",{result:"copied"}),event("story_download_request",{device:"카카오톡 앱"}),event("story_download_response",{status:200}),event("story_download_error",{status:503})];
 const a=buildAnalytics({events,first:new Map(),visitorMade:()=>false,quizzes:[]});
 assert.equal(a.shareRows.find(r=>r.channel==="story").attempts,1);
 assert.equal(a.storyDelivery.requests,1);assert.equal(a.storyDelivery.responses,1);assert.equal(a.storyDelivery.errors,1);assert.equal(a.storyDelivery.devices[0].name,"카카오톡 앱");
});
