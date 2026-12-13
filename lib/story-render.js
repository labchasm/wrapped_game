// 서버에서 공개 가능한 단서와 이미 가린 사진만 사용.
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { drawStory, STORY_WIDTH, STORY_HEIGHT } from "./story-layout.js";
import { readMaskedQuizImage } from "./images.js";

const root=process.cwd();
let ready;
async function assets(){
  if(!ready) ready=(async()=>{
    const fonts=[
      ["public/fonts/KartGothic-Bold.woff2","Kart Gothic"],
      ["public/fonts/KartGothic-ExtraBold.woff2","Kart Gothic"],
      ["node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2","Anton"],
      ["node_modules/pretendard/dist/public/static/Pretendard-Bold.otf","Pretendard Variable"],
      ["node_modules/pretendard/dist/public/static/Pretendard-ExtraBold.otf","Pretendard Variable"],
    ];
    for(const [file,name] of fonts)if(!GlobalFonts.registerFromPath(path.join(root,file),name))throw new Error("story font registration failed");
    const raster=async file=>loadImage(await sharp(await fs.readFile(path.join(root,file))).png().toBuffer());
    const [logo,art]=await Promise.all([raster("public/brand/wordmark-white.svg"),raster("public/brand/dancers.svg")]);
    return {logo,art};
  })().catch(e=>{ready=null;throw e});
  return ready;
}
export async function renderStory(quiz,{readImage=readMaskedQuizImage,lang="ko"}={}){
  if(!quiz?.clues||!Array.isArray(quiz.clues.artists)||quiz.options?.length!==4)throw new Error("invalid story quiz");
  const {logo,art}=await assets();
  let photo=null;
  if(quiz.clues.image?.url){
    // 실제 공개 퀴즈의 가린 사진만 읽음. 로딩 실패 시 글자형 단서 사용.
    try {
      const buf=await readImage(quiz.clues.image.url);
      if(buf&&buf.length<=2*1024*1024){
        const safe=await sharp(buf,{limitInputPixels:8_000_000}).resize(880,1600,{fit:"inside",withoutEnlargement:true}).png().toBuffer();
        photo=await loadImage(safe);
      }
    } catch {}
  }
  const canvas=createCanvas(STORY_WIDTH,STORY_HEIGHT);
  drawStory(canvas.getContext("2d"),quiz,{logo,art,photo},lang);
  const png=await sharp(canvas.toBuffer("image/png")).png({compressionLevel:9}).toBuffer();
  if(!png.length||png.length>4*1024*1024)throw new Error("story image size");
  return png;
}
