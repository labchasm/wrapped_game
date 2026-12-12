// 게임 DB 읽기 전용. 이 사이트는 select 만 함 (쓰기·삭제 코드 없음)
// SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 가 없으면 LOCAL_DB(게임의 .data/db.json 경로)로 테스트
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";

const useSupabase = !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
let sb;
const supa = () => (sb ??= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }));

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
  if (!process.env.LOCAL_DB) throw new Error("DB 설정이 없어요 (SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 또는 LOCAL_DB)");
  const db = JSON.parse(await fs.readFile(process.env.LOCAL_DB, "utf8"));
  return db[table] || [];
}
