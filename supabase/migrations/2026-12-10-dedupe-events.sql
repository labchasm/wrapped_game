-- 2026-12-10: 중복 결산 출제 막기 + 행동 기록(events)
-- 이미 운영 중인 DB 에 한 번 실행. 여러 번 실행해도 안전함.
-- ⚠ 이 SQL 을 먼저 실행한 다음에 새 코드를 배포해야 함 (순서가 바뀌면 결산 올리기가 실패함)

alter table players add column if not exists device_key text;
alter table players add column if not exists device text;

alter table quizzes add column if not exists content_key text;
alter table quizzes add column if not exists answer_key text;
alter table quizzes add column if not exists device_key text;
alter table quizzes add column if not exists duplicate_of uuid references quizzes(id) on delete set null;

create table if not exists events (
  id          uuid primary key,
  player_id   uuid references players(id) on delete cascade,
  visitor     text,
  name        text not null,
  path        text,
  props       jsonb not null default '{}',
  device_key  text,
  created_at  timestamptz not null default now()
);

create index if not exists quizzes_content_idx on quizzes(content_key);
create index if not exists quizzes_device_idx on quizzes(device_key);
create index if not exists events_name_idx on events(name, created_at);
alter table events enable row level security;
