/** @type {import('next').NextConfig} */
const nextConfig={
 serverExternalPackages:["@napi-rs/canvas"],
 outputFileTracingIncludes:{"/api/story/*":[
  "./public/fonts/KartGothic-*.woff2",
  "./public/brand/wordmark-white.svg","./public/brand/dancers.svg",
  "./node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  "./node_modules/pretendard/dist/public/static/Pretendard-Bold.otf",
  "./node_modules/pretendard/dist/public/static/Pretendard-ExtraBold.otf",
  "./node_modules/@napi-rs/canvas-linux-*/**/*"
 ]}
};
export default nextConfig;
