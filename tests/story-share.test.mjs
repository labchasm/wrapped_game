import test from "node:test";
import assert from "node:assert/strict";
import {sharePreparedStory,storyImageUrl,storyNote,loadStoryImage} from "../app/_components/story.js";
const blob=new Blob(["png"],{type:"image/png"}),url="https://www.wrapped-game.com/q/test?utm_source=story&utm_medium=share";
test("지원 환경: 클릭 즉시 링크 복사 및 파일 공유 시작, 다운로드 아님",async()=>{
 const calls=[];let resolveCopy;
 const nav={userAgent:"Chrome",clipboard:{writeText:x=>{calls.push(x);return new Promise(r=>resolveCopy=r)}},canShare:x=>x.files.length===1,share:x=>{calls.push(x);return Promise.resolve()}};
 const p=sharePreparedStory(blob,url,nav);
 assert.equal(calls.length,2);assert.equal(calls[1].files[0].name,"guess-my-no1.png");assert.equal(calls[1].text,undefined);
 resolveCopy();assert.deepEqual(await p,{result:"shared",copied:true});
});
test("인앱, 미지원, 준비 전, 취소, 복사 실패",async()=>{
 const nav={userAgent:"KAKAOTALK",clipboard:{writeText:async()=>{}},canShare:()=>true,share:()=>{throw Error("must not open")}};
 assert.deepEqual(await sharePreparedStory(blob,url,nav),{result:"unavailable",copied:true});
 assert.deepEqual(await sharePreparedStory(null,url,{}),{result:"not_ready",copied:false});
 const r=await sharePreparedStory(blob,url,{userAgent:"Safari",canShare:()=>true,share:()=>Promise.reject(Object.assign(new Error(),{name:"AbortError"}))});
 assert.deepEqual(r,{result:"cancelled",copied:false});assert.ok(!storyNote(r).includes("저장했어요"));
});
test("다운로드는 실제 GET 주소, PNG만 미리 읽기",async()=>{
 assert.equal(storyImageUrl("abc",true,"test"),"/api/story/abc?download=1&attempt=test");
 assert.equal(storyImageUrl("abc",true,"test","en"),"/api/story/abc?download=1&attempt=test&lang=en");
 assert.equal(storyImageUrl("abc"),"/api/story/abc");
 await assert.rejects(loadStoryImage("abc",null,async()=>new Response("error",{status:503})));
 assert.equal((await loadStoryImage("abc",null,async()=>new Response(blob))).size,blob.size);
});
