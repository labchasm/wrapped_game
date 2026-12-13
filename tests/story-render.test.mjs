import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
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
