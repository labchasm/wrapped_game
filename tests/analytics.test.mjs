import test from "node:test";
import assert from "node:assert/strict";
import {analyticsPath,cleanAnalyticsProps,editSummary} from "../lib/analytics.js";
import {ga4Event,ga4PageLocation,ga4Path} from "../lib/ga4.js";
test("복원 경로 및 민감 데이터 제거",()=>{assert.equal(analyticsPath("/r/secret?x=1"),"/r/[redacted]");assert.equal(analyticsPath("/q/invalid"),"/q/[invalid]");assert.deepEqual(cleanAnalyticsProps({utm_source:"KAKAO",secret:"abc",nickname:"name",ref:"https://example.com/r/secret",duration_ms:1234.6}),{utm_source:"kakao",duration_ms:1235})});
test("수정값 원문 대신 수정 여부만 수집",()=>{const s=editSummary({artists:[{name:"A"}]},{artists:[{name:"B"}]});assert.equal(s.changed_count,1);assert.equal(s.top_artist_changed,true);assert.ok(Object.values(s).every(v=>typeof v==="number"||typeof v==="boolean"))});
test("GA4 페이지 경로에서 퀴즈 ID·복구 토큰·임의 쿼리 제거",()=>{
 assert.equal(ga4Path("/q/123e4567-e89b-12d3-a456-426614174000"),"/q/[id]");
 assert.equal(ga4Path("/r/private-secret"),"/r/[redacted]");
 assert.equal(ga4PageLocation({origin:"https://www.wrapped-game.com",pathname:"/q/123e4567-e89b-12d3-a456-426614174000",search:"?utm_source=Instagram&utm_medium=Story&secret=token"}),"https://www.wrapped-game.com/q/[id]?utm_source=instagram&utm_medium=story");
});
test("GA4 이벤트는 허용한 필드만 보내고 생성 결과를 표준화",()=>{
 assert.deepEqual(ga4Event("quiz_create_result",{quiz_id:"123e4567-e89b-12d3-a456-426614174000",result:"ok",platform:"Spotify",artist:"private name"}),{name:"quiz_create",params:{platform:"Spotify",result:"success"}});
 assert.deepEqual(ga4Event("question_answer",{quiz_id:"123e4567-e89b-12d3-a456-426614174000",correct:true,choice_position:2,mode:"first",artist:"private name"}),{name:"question_answer",params:{mode:"first",correct:true,choice_position:2}});
});
