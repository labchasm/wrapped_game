# GUESS MY NO.1. — LAB CHASM 2026 연말 결산 퀴즈

> 내가 올해 가장 많이 들은 아티스트, 너는 맞힐 수 있을까?

연말 결산(Spotify Wrapped / Apple Music 리플레이 / Melon MY RECORD)을 올리면 **1위 아티스트를 가린 퀴즈**가 만들어지고,
다른 리스너들의 1위를 4지선다로 맞히는 게임을 하는 모바일 웹 서비스입니다. 기획: `../기획_v2_GUESS_MY_NO1.md`

## 빠른 시작 (로컬)

```bash
npm install
npm run seed      # 랩캐즘 멤버 초기 문제 등록 (data/members.json 필요, 아래 참고)
npm run dev       # http://localhost:3000
```

환경변수 없이도 돌아갑니다.
- DB → 로컬 파일 `.data/db.json`
- 이미지 인식 → 꺼짐 ("직접 입력" 화면으로 진행)
- 오답 보기 → 참여자 데이터 + 예비 목록에서 고름

`.env.example` 을 `.env.local` 로 복사해 키를 넣으면 Supabase / Claude API 를 씁니다.

## 배포 순서 (Vercel + Supabase)

1. Supabase 프로젝트 생성 → SQL Editor 에서 `supabase/schema.sql` 실행
2. Project Settings → API 에서 `URL`, `service_role` 키 확인
3. Anthropic Console 에서 API 키 발급
4. Vercel 에 이 저장소 연결 → Environment Variables 에 `.env.example` 의 값 입력
5. 로컬에서 `.env.local` 에 같은 값을 넣고 `npm run seed` → Supabase 에 멤버 문제 등록

## 구조

```
app/
  page.js              홈
  upload/              플랫폼별 업로드 안내 + 이미지 업로드
  confirm/             인식 결과 확인·수정 + 닉네임 + 동의 → 내 퀴즈 생성
  play/                최초 게임 10문제 → 이후 무제한 추가 플레이
  result/              첫 게임 결과(스냅샷) + 현재 랭킹
  me/                  내 퀴즈 응답 통계, 공유(링크·스토리 이미지), 내 기록 링크, 삭제
  q/[id]/              공유 링크로 들어온 퀴즈 (업로드 없이 풀기)
  r/[secret]/          내 기록 링크 (다른 브라우저에서 내 기록 이어보기)
  api/                 extract · quiz · game/next · answer · me · restore
lib/
  store.js             저장소 (Supabase ↔ 로컬 JSON 자동 전환)
  claude.js            Claude API: 결산 이미지 읽기, 오답 후보 생성
  artists.js           아티스트 이름 정규화, 애플 뮤직 검색으로 고유 ID
  quiz.js              단서 만들기(1위 곡·앨범 가림), 오답 보기 고르기, 퀴즈 생성
  game.js              출제, 채점, 랭킹
data/members.example.json  멤버 초기 문제 형식 예시. 실제 파일 data/members.json 은 정답이 들어 있어 git 에 없음
                       (운영자에게 받아 넣기. 화면엔 익명 "이 리스너가". 오답 보기 수정 후 `npm run seed:reset`)
public/brand/          랩캐즘 로고·에셋 (Figma Branding-Lab)
public/examples/       업로드 안내 예시 (멤버 결산 블러 처리)
public/fonts/          카트고딕 웹폰트 (한글 2,350자 서브셋)
supabase/schema.sql    DB 스키마
```

## 핵심 규칙

- **원본 이미지는 저장하지 않음.** 서버 메모리에서 읽고 버림. 게임에는 텍스트로 다시 그린 단서만 노출 (애플·멜론 이미지에 1위 사진이 있음)
- **1위 아티스트의 곡·앨범은 ??? 로 가림.** 스포티파이는 곡 아티스트가 이미지에 없어서 AI 가 추정 → 확인 화면에서 수정 가능, 추정값은 단서에 표시하지 않음
- **정답은 응답 전 브라우저로 보내지 않음.** 채점은 서버에서
- **보기 4개는 퀴즈 생성 때 한 번 정해 저장.** 모두 같은 보기를 보고, 보기 ID 로 집계
- **오답 보기:** 동시 청취 풀(다른 참여자 결산) 최대 1개 + Claude 후보(애플 뮤직에서 실존 확인) + 예비 목록
- **최초 게임:** 10문제 (문제가 10개 미만이면 있는 만큼), 그중 최대 4개는 멤버 문제
- **랭킹 점수 = 누적 정답 수 × 정답률** (일반 게임 응답만, 첫 게임 완료자만). 상위 N% 는 랭킹 대상이 `RANK_MIN_PLAYERS`(기본 30)명 이상일 때 표시
- **공유 링크 응답**은 퀴즈 통계에만 반영, 랭킹에는 미반영
- **사용자 식별:** 회원가입 없이 httpOnly 쿠키. 인스타 인앱 ↔ 사파리처럼 브라우저가 바뀌면 `내 기록 링크(/r/...)` 로 복구
- Supabase 는 RLS 를 켜고 정책을 두지 않음 → 모든 접근은 서버(service role)에서만

## 데이터 분석

Supabase 대시보드 → Table Editor 에서 각 테이블을 CSV 로 내려받으면 됩니다.
- `submissions` + `submission_items`: 실제 청취 데이터 (consent_content = true 인 것만 콘텐츠에 사용)
- `quiz_options` + `answers`: 어떤 보기가 나왔고 무엇을 골랐는지 (인식 데이터)
