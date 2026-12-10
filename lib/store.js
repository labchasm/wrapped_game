// 데이터 저장소. SUPABASE_URL 이 있으면 Supabase, 없으면 로컬 파일(.data/db.json)을 씁니다.
// 게임 로직은 이 파일의 insert / select / update / remove 만 사용합니다.
import { createClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";

const useSupabase = !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
export const backend = useSupabase ? "supabase" : "local";

// ---------- Supabase ----------
let sb;
export const supa = () =>
  (sb ??= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  }));

function applyFilters(q, filters = {}) {
  for (const [k, v] of Object.entries(filters)) {
    if (v && typeof v === "object" && Array.isArray(v.in)) q = q.in(k, v.in.length ? v.in : ["__none__"]);
    else if (v === null) q = q.is(k, null);
    else q = q.eq(k, v);
  }
  return q;
}

async function sbSelect(table, filters, columns = "*") {
  const out = [];
  const PAGE = 1000; // Supabase 는 한 번에 최대 1000행
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await applyFilters(supa().from(table).select(columns), filters).range(from, from + PAGE - 1);
    if (error) throw new Error(`select ${table}: ${error.message}`);
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}

// ---------- Local JSON ----------
const FILE = path.join(process.cwd(), ".data", "db.json");
const TABLES = ["players", "artists", "submissions", "submission_items", "quizzes", "quiz_options", "answers", "first_games", "events"];
let cache = null;
let chain = Promise.resolve();

async function load() {
  if (cache) return cache;
  try {
    cache = JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    cache = {};
  }
  for (const t of TABLES) cache[t] ??= [];
  return cache;
}
async function save() {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(cache, null, 1));
}
// 로컬 모드에서 동시 요청이 파일을 덮어쓰지 않도록 순서대로 처리
const locked = (fn) => {
  const run = chain.then(fn, fn);
  chain = run.catch(() => {});
  return run;
};
const match = (row, filters = {}) =>
  Object.entries(filters).every(([k, v]) =>
    v && typeof v === "object" && Array.isArray(v.in) ? v.in.includes(row[k]) : (row[k] ?? null) === v
  );

const UNIQUE = { players: [["secret"]], artists: [["id"]], answers: [["player_id", "quiz_id"]], first_games: [["player_id"]] };
export class DuplicateError extends Error {}

// ---------- Public API ----------
const now = () => new Date().toISOString();

export async function insert(table, rows) {
  const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({
    ...(table === "artists" || table === "first_games" ? {} : { id: crypto.randomUUID() }),
    ...r,
  }));
  if (!list.length) return [];
  if (useSupabase) {
    // defaultToNull:false → 여러 행을 넣을 때 빠진 칸에 null 대신 DB 기본값을 씀
    const { data, error } = await supa().from(table).insert(list, { defaultToNull: false }).select();
    if (error) {
      if (error.code === "23505") throw new DuplicateError(error.message);
      throw new Error(`insert ${table}: ${error.message}`);
    }
    return data;
  }
  return locked(async () => {
    const db = await load();
    for (const r of list) {
      for (const cols of UNIQUE[table] || []) {
        if (db[table].some((x) => cols.every((c) => x[c] === r[c]))) throw new DuplicateError(`${table} duplicate`);
      }
    }
    const stamped = list.map((r) => ({ created_at: now(), ...r }));
    db[table].push(...stamped);
    await save();
    return stamped;
  });
}

// 아티스트처럼 "있으면 두고 없으면 넣기"
export async function upsertIgnore(table, rows) {
  if (!rows.length) return;
  if (useSupabase) {
    const { error } = await supa().from(table).upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw new Error(`upsert ${table}: ${error.message}`);
    return;
  }
  return locked(async () => {
    const db = await load();
    for (const r of rows) if (!db[table].some((x) => x.id === r.id)) db[table].push({ created_at: now(), ...r });
    await save();
  });
}

export async function select(table, filters = {}, columns) {
  if (useSupabase) return sbSelect(table, filters, columns);
  const db = await load();
  return db[table].filter((r) => match(r, filters)).map((r) => ({ ...r }));
}

export async function selectOne(table, filters, columns) {
  return (await select(table, filters, columns))[0] || null;
}

export async function update(table, filters, patch) {
  if (useSupabase) {
    const { error } = await applyFilters(supa().from(table).update(patch), filters);
    if (error) throw new Error(`update ${table}: ${error.message}`);
    return;
  }
  return locked(async () => {
    const db = await load();
    for (const r of db[table]) if (match(r, filters)) Object.assign(r, patch);
    await save();
  });
}

// 로컬 모드에서는 Supabase 의 on delete cascade 를 흉내냄
const CASCADE = {
  players: [["submissions", "player_id"], ["quizzes", "player_id"], ["answers", "player_id"], ["first_games", "player_id"], ["events", "player_id"]],
  submissions: [["submission_items", "submission_id"], ["quizzes", "submission_id"]],
  quizzes: [["quiz_options", "quiz_id"], ["answers", "quiz_id"]],
  quiz_options: [["answers", "option_id"]],
};
export async function remove(table, filters) {
  if (useSupabase) {
    const { error } = await applyFilters(supa().from(table).delete(), filters);
    if (error) throw new Error(`delete ${table}: ${error.message}`);
    return;
  }
  return locked(async () => {
    const db = await load();
    const drop = (t, f) => {
      const gone = db[t].filter((r) => match(r, f));
      db[t] = db[t].filter((r) => !match(r, f));
      for (const [child, col] of CASCADE[t] || []) if (gone.length) drop(child, { [col]: { in: gone.map((g) => g.id) } });
    };
    drop(table, filters);
    await save();
  });
}
