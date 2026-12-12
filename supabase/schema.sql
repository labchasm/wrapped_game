-- GUESS MY NO.1. — Supabase schema
-- Supabase 대시보드 → SQL Editor 에 붙여넣고 실행.
-- 모든 읽기/쓰기는 Next.js 서버(service role 키)에서만 합니다.
-- 그래서 RLS 를 켜고 정책을 만들지 않아 브라우저(anon 키)에서는 아무것도 못 읽게 막습니다.

create table if not exists players (
  id          uuid primary key,
  secret      text not null unique,          -- 쿠키 & 소유자 비밀 링크에 쓰는 값
  nickname    text,
  is_member   boolean not null default false,
  device_key  text,                          -- 접속 환경 해시 (IP+OS, IP 원본은 저장 안 함)
  device      text,                          -- 예: iOS 18 · 인스타 앱
  created_at  timestamptz not null default now()
);

create table if not exists artists (
  id          text primary key,               -- 'am:<애플뮤직 artistId>' 또는 'n:<정규화 이름>'
  name        text not null,
  created_at  timestamptz not null default now()
);

create table if not exists submissions (
  id              uuid primary key,
  player_id       uuid not null references players(id) on delete cascade,
  platform        text not null check (platform in ('Spotify','Apple Music','Melon','YouTube Music')),
  year            int  not null default 2026,
  minutes         int,                         -- null = 이미지에 없음 (0 과 구분)
  genre           text,
  is_member       boolean not null default false,
  consent_game    boolean not null,            -- 일반 게임 출제 동의
  consent_content boolean not null,            -- 랩캐즘 콘텐츠(익명 통계) 활용 동의
  raw             jsonb not null,              -- 확인 화면에서 확정된 원본 텍스트 전체
  created_at      timestamptz not null default now()
);

create table if not exists submission_items (
  id            uuid primary key,
  submission_id uuid not null references submissions(id) on delete cascade,
  kind          text not null check (kind in ('artist','song','album')),
  rank          int  not null,
  name          text not null,                 -- 원문 그대로 (아티스트명 / 곡명 / 앨범명)
  artist_name   text,                          -- 곡·앨범의 아티스트 (원문)
  artist_guessed boolean not null default false, -- 스포티파이처럼 이미지에 없어 추정한 경우
  artist_id     text references artists(id),   -- 정규화된 아티스트 (kind='artist' 일 때)
  temperature   int                            -- 멜론 온도(°)
);

create table if not exists quizzes (
  id            uuid primary key,
  submission_id uuid not null references submissions(id) on delete cascade,
  player_id     uuid not null references players(id) on delete cascade,
  nickname      text,
  platform      text not null,
  is_member     boolean not null default false,
  playable      boolean not null default true, -- 일반 게임 출제 여부 (동의 + 운영자 판단)
  clues         jsonb not null,                -- 1위를 가린 단서 (화면에 그대로 보여줌)
  content_key   text,                          -- 같은 결산인지 알아보는 값 (lib/dedupe.js)
  answer_key    text,                          -- 플랫폼 + 1위 아티스트
  device_key    text,
  duplicate_of  uuid references quizzes(id) on delete set null, -- 먼저 올라온 같은 결산
  created_at    timestamptz not null default now()
);

create table if not exists quiz_options (
  id          uuid primary key,
  quiz_id     uuid not null references quizzes(id) on delete cascade,
  artist_id   text references artists(id),
  name        text not null,
  is_correct  boolean not null,
  source      text not null,                   -- answer / pool / ai / fallback
  sort        int  not null
);

create table if not exists answers (
  id          uuid primary key,
  player_id   uuid not null references players(id) on delete cascade,
  quiz_id     uuid not null references quizzes(id) on delete cascade,
  option_id   uuid not null references quiz_options(id) on delete cascade,
  is_correct  boolean not null,
  ms          int,                             -- 응답 소요 시간
  route       text not null check (route in ('game','share')),
  created_at  timestamptz not null default now(),
  unique (player_id, quiz_id)                  -- 같은 문제 중복 응답 방지
);

create table if not exists first_games (
  player_id     uuid primary key references players(id) on delete cascade,
  quiz_ids      jsonb not null,                -- 최초 게임에 배정된 문제 순서
  done          boolean not null default false,
  correct       int,
  total         int,
  rank          int,                           -- 완료 당시 순위 (스냅샷)
  ranked_count  int,                           -- 완료 당시 랭킹 대상 인원
  finished_at   timestamptz,
  created_at    timestamptz not null default now()
);

-- 행동 기록 (방문·유입·업로드·공유). 성과 정리용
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

create index if not exists answers_quiz_idx on answers(quiz_id);
create index if not exists answers_player_idx on answers(player_id);
create index if not exists items_submission_idx on submission_items(submission_id);
create index if not exists options_quiz_idx on quiz_options(quiz_id);
create index if not exists quizzes_content_idx on quizzes(content_key);
create index if not exists quizzes_device_idx on quizzes(device_key);
create index if not exists events_name_idx on events(name, created_at);

alter table players          enable row level security;
alter table artists          enable row level security;
alter table submissions      enable row level security;
alter table submission_items enable row level security;
alter table quizzes          enable row level security;
alter table quiz_options     enable row level security;
alter table answers          enable row level security;
alter table first_games      enable row level security;
alter table events           enable row level security;
