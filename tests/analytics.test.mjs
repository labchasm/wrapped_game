import test from "node:test";
import assert from "node:assert/strict";
import {analyticsPath,cleanAnalyticsProps,editSummary} from "../lib/analytics.js";
test("복원 경로 및 민감 데이터 제거",()=>{assert.equal(analyticsPath("/r/secret?x=1"),"/r/[redacted]");assert.equal(analyticsPath("/q/invalid"),"/q/[invalid]");assert.deepEqual(cleanAnalyticsProps({utm_source:"KAKAO",secret:"abc",nickname:"name",ref:"https://example.com/r/secret",duration_ms:1234.6}),{utm_source:"kakao",duration_ms:1235})});
test("수정값 원문 대신 수정 여부만 수집",()=>{const s=editSummary({artists:[{name:"A"}]},{artists:[{name:"B"}]});assert.equal(s.changed_count,1);assert.equal(s.top_artist_changed,true);assert.ok(Object.values(s).every(v=>typeof v==="number"||typeof v==="boolean"))});
