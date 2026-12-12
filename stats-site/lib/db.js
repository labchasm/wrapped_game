// 게임 DB 접근. 숫자 계산은 select 만 쓰고, 쓰기는 신고된 문제 고치기(lib/admin.js)에서만 씀
// SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 가 없으면 LOCAL_DB(게임의 .data/db.json 경로)로 테스트
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

const useSupabase = !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
let sb;
const supa = () => (sb ??= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }));

async function readLocal() {
  if (!process.env.LOCAL_DB) throw new Error("DB 설정이 없어요 (SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 또는 LOCAL_DB)");
  return JSON.parse(await fs.readFile(process.env.LOCAL_DB, "utf8"));
}

export async function select(table, _filters = {}, columns = "*") {
  if (useSupabase) {
    const out = [];
    const PAGE = 1000; // Supabase 는 한 번에 최대 1000행
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supa().from(table).select(columns).order(table === "first_games" ? "player_id" : "id", { ascending: true }).range(from, from + PAGE - 1);
      if (error) throw new Error(`select ${table}: ${error.message}`);
      out.push(...data);
      if (data.length < PAGE) return out;
    }
  }
  return (await readLocal())[table] || [];
}

// 같음(=) 조건만 되는 작은 조회 (예: { id }, { quiz_id }, { name: "quiz_report" })
export async function find(table, filters = {}, columns = "*") {
  if (useSupabase) {
    let q = supa().from(table).select(columns);
    for (const [k, v] of Object.entries(filters)) q = q.eq(k, v);
    const { data, error } = await q;
    if (error) throw new Error(`select ${table}: ${error.message}`);
    return data;
  }
  return ((await readLocal())[table] || []).filter((r) => Object.entries(filters).every(([k, v]) => r[k] === v));
}

// 로컬 모드 주의: 게임 개발 서버는 db.json 을 메모리에 들고 있다가 통째로 다시 씀
// → 대시보드에서 고친 뒤엔 게임 개발 서버를 다시 켜야 반영되고, 안 그러면 게임 쪽 저장이 덮어씀 (운영 Supabase 는 문제없음)
async function writeLocal(fn) {
  const db = await readLocal();
  const out = fn(db);
  await fs.writeFile(process.env.LOCAL_DB, JSON.stringify(db, null, 2));
  return out;
}

export async function update(table, filters, patch) {
  if (useSupabase) {
    let q = supa().from(table).update(patch);
    for (const [k, v] of Object.entries(filters)) q = q.eq(k, v);
    const { error } = await q;
    if (error) throw new Error(`update ${table}: ${error.message}`);
    return;
  }
  return writeLocal((db) => {
    for (const r of db[table] || []) if (Object.entries(filters).every(([k, v]) => r[k] === v)) Object.assign(r, patch);
  });
}

export async function insert(table, row) {
  const full = { id: randomUUID(), created_at: new Date().toISOString(), ...row };
  if (useSupabase) {
    const { error } = await supa().from(table).insert(full);
    if (error) throw new Error(`insert ${table}: ${error.message}`);
    return full;
  }
  return writeLocal((db) => {
    (db[table] ??= []).push(full);
    return full;
  });
}

// 게임용(이미 가린) 사진 읽기·새로 저장. 게임 lib/images.js 와 같은 버킷·파일 이름 규칙
const BUCKET = "quiz-images";
const localImages = () => path.join(path.dirname(process.env.LOCAL_DB || "."), "images");
const nameOf = (url) => String(url || "").split("/").pop().split("?")[0];

export async function readQuizImage(url) {
  const name = nameOf(url);
  if (!/^[0-9a-f-]{36}\.jpg$/.test(name)) throw new Error("사진 주소가 올바르지 않아요");
  if (useSupabase) {
    const { data, error } = await supa().storage.from(BUCKET).download(name);
    if (error) throw new Error(`image download: ${error.message}`);
    return Buffer.from(await data.arrayBuffer());
  }
  return fs.readFile(path.join(localImages(), name));
}

export async function saveQuizImage(buf) {
  const name = `${randomUUID()}.jpg`;
  if (useSupabase) {
    const { error } = await supa().storage.from(BUCKET).upload(name, buf, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
    if (error) throw new Error(`image upload: ${error.message}`);
    return supa().storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
  }
  await fs.mkdir(localImages(), { recursive: true });
  await fs.writeFile(path.join(localImages(), name), buf);
  return `/api/img/${name}`;
}
