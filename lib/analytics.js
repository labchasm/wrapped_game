// 분석 데이터에 개인 복원 주소·원문·비밀값을 남기지 않음.
export const NEW_EVENTS=["platform_select","extract_start","confirm_edit_summary","quiz_submit","quiz_create_result","question_view","question_answer","question_error","question_empty","image_zoom","taste_complete","result_view","my_quiz_view","quiz_preview_open","quiz_format_change","restore_result","share_attempt","upload_start","follow_impression","story_download_request","story_share_result","story_link_copy"];
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export const validId=v=>typeof v==="string"&&UUID.test(v)?v:null;
const paths=new Set(["/","/upload","/confirm","/play","/result","/me","/taste","/deploy-check"]);
export function analyticsPath(v){
 if(typeof v!=="string")return null;
 const p=v.split(/[?#]/,1)[0];
 if(p==="/r"||p.startsWith("/r/"))return "/r/[redacted]";
 if(paths.has(p))return p;
 if(p.startsWith("/q/"))return validId(p.slice(3))?p:"/q/[invalid]";
 return "/other";
}
const enumOf=(...a)=>v=>a.includes(v)?v:undefined;
const int=max=>v=>Number.isFinite(v)&&v>=0?Math.min(max,Math.round(v)):undefined;
const bool=v=>typeof v==="boolean"?v:undefined;
const id=v=>validId(v)||undefined;
const slug=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(v)?v.toLowerCase():undefined;
const rules={
 event_version:int(2),session_id:id,attempt_id:id,quiz_id:id,
 platform:enumOf("Spotify","Apple Music","Melon","YouTube Music"),mode:enumOf("first","extra","share","taste","preview","unknown"),
 format:enumOf("photo","text"),previous:enumOf("photo","text"),current:enumOf("photo","text"),
 position:int(10000),choice_position:int(4),duration_ms:int(3600000),choice_ms:int(3600000),server_ms:int(3600000),status:int(599),
 correct:bool,top_artist_changed:bool,is_replacement:bool,copied:bool,
 changed_count:int(100),artists_changed:int(20),songs_changed:int(20),albums_changed:int(20),temperature_changed:int(20),minutes_changed:bool,genre_changed:bool,platform_changed:bool,
 response_count:int(1000000),answered_count:int(10000),input_mode:enumOf("ai","manual"),
 from:enumOf("home","result","shared","taste","me","upload","confirm","extract_fail","direct"),
 to:enumOf("story","kakao","x","threads","link"),
 result:enumOf("kakao","shared","copied","opened","downloaded","cancelled","failed","ok","existing","requested","unavailable","not_ready"),
 reason:enumOf("required_consent","missing_artists","http_error","network","not_found","unavailable","empty","invalid_input","unknown"),
 utm_source:slug,utm_medium:slug,utm_campaign:slug,
 ref:v=>typeof v==="string"&&/^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/i.test(v)&&v.length<=120?v.toLowerCase():undefined
};
export function cleanAnalyticsProps(props){
 const out={};for(const [k,v] of Object.entries(props||{})){if(Object.hasOwn(rules,k)){const x=rules[k](v);if(x!==undefined)out[k]=x}}return out;
}
export const quizFormat=q=>q?.clues?.image?"photo":"text";
export const questionProps=(q,mode,position)=>({quiz_id:q?.id,platform:q?.platform||q?.clues?.platform,mode,position,format:quizFormat(q)});
export function editSummary(a,b){
 const norm=v=>String(v??"").trim().normalize("NFC").toLowerCase();
 const changed=(k,fields)=>{let n=0;for(let i=0;i<Math.max(a[k]?.length||0,b[k]?.length||0);i++)for(const f of fields)if(norm(a[k]?.[i]?.[f])!==norm(b[k]?.[i]?.[f]))n++;return n};
 const x={artists_changed:changed("artists",["name"]),temperature_changed:changed("artists",["temperature"]),songs_changed:changed("songs",["title","artist"]),albums_changed:changed("albums",["title","artist"]),minutes_changed:norm(a.minutes)!==norm(b.minutes),genre_changed:norm(a.genre)!==norm(b.genre),platform_changed:a.platform!==b.platform,top_artist_changed:norm(a.artists?.[0]?.name)!==norm(b.artists?.[0]?.name)};
 return {...x,changed_count:x.artists_changed+x.temperature_changed+x.songs_changed+x.albums_changed+Number(x.minutes_changed)+Number(x.genre_changed)+Number(x.platform_changed)};
}
