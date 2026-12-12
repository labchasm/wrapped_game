-- 2026-12-12: 유튜브 뮤직 결산 받기
-- 이미 운영 중인 DB 에 한 번 실행. 여러 번 실행해도 안전함.
-- ⚠ 이 SQL 을 먼저 실행한 다음에 새 코드를 배포해야 함 (안 하면 유튜브 뮤직 퀴즈 저장이 실패함)

alter table submissions drop constraint if exists submissions_platform_check;
alter table submissions add constraint submissions_platform_check
  check (platform in ('Spotify','Apple Music','Melon','YouTube Music'));
