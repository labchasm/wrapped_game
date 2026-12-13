import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {createCanvas,GlobalFonts} from "@napi-rs/canvas";
import {renderStory} from "../lib/story-render.js";
const quiz={nickname:"테스트 리스너",clues:{platform:"Spotify",artists:[{rank:2,name:"실리카겔"},{rank:3,name:"wave to earth"},{rank:4,name:"새소년"},{rank:5,name:"한글 긴 이름을 가진 아티스트"}]},options:["A","B","C","D"].map(name=>({name}))};
test("실제 서버 글자형/사진형 PNG, 이미지 오류 시 글자형",async()=>{
 const text=await renderStory(quiz);
 const m=await sharp(text).metadata();assert.equal(m.width,1080);assert.equal(m.height,1920);assert.equal(m.format,"png");
 const en=await renderStory(quiz,{lang:"en"});assert.notDeepEqual(en,text);assert.equal((await sharp(en).metadata()).width,1080);
 const sample=await sharp({create:{width:300,height:700,channels:3,background:"#123456"}}).jpeg().toBuffer();
 const photo={...quiz,clues:{...quiz.clues,image:{url:"/test-masked.jpg"}}};
 let called=0;
 const png=await renderStory(photo,{readImage:async()=>{called++;return sample}});
 assert.equal(called,1);assert.notDeepEqual(png,text);assert.equal((await sharp(png).metadata()).height,1920);
 assert.deepEqual(await renderStory(photo,{readImage:async()=>null}),text);
});

// 폰트 등록 성공만으로는 굵기 선택을 보장하지 않으므로 실제 글자 폭도 검증한다.
test("스토리 브랜드 글꼴과 가변 굵기 실제 측정",async()=>{
 await renderStory(quiz);
 const families=GlobalFonts.families.map(f=>f.family);
 for(const name of ["StoryKartBold","StoryKartExtraBold","Anton","Pretendard Variable"])assert.ok(families.includes(name),name);
 const g=createCanvas(1080,1920).getContext("2d");
 const width=(font,text)=>{g.font=font;return g.measureText(text).width};
 const korean="2026년 1위 아티스트는?",mixed="실리카겔 wave to earth";
 const bold=width('400 62px StoryKartBold',korean),extra=width('400 62px StoryKartExtraBold',korean);
 assert.ok(Math.abs(extra-525.3883)<.1);assert.ok(Math.abs(bold-510.0123)<.1);
 assert.ok(Math.abs(width('400 48px Anton',"WHO'S MY NO.1?")-291.3281)<.1);
 assert.ok(Math.abs(width('700 46px "Pretendard Variable"',mixed)-465.0524)<.1);
 assert.ok(width('800 46px "Pretendard Variable"',mixed)>width('700 46px "Pretendard Variable"',mixed));
});
