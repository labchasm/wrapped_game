# GUESS MY NO.1. — LAB CHASM 2026 연말 결산 퀴즈

> 내가 올해 가장 많이 들은 아티스트, 다른 사람이 맞힐 수 있을까?

연말 결산(Spotify Wrapped / Apple Music 리플레이 / Melon MY RECORD) 캡처를 올리면 **1위 아티스트를 가린 퀴즈**가 만들어지고,
다른 리스너들의 1위를 4지선다로 맞히는 모바일 웹 게임입니다.

- **운영 주소:** https://wrapped-game-nu.vercel.app
- **문서**
  - [docs/기획.md](docs/기획.md) — 기획안 v2 (왜 만들었는지, 규칙, 플로우)
  - [docs/작업기록.md](docs/작업기록.md) — 지금까지 만든 과정, 주요 결정과 이유, 겪은 문제
  - [docs/할일.md](docs/할일.md) — 남은 할 일 (오픈 전 / 오픈 후)
  - [CLAUDE.md](CLAUDE.md) — AI 코딩 도구(Claude Code, Codex 등)용 작업 규칙. 사람도 읽어두면 좋아요

---

## 1. 화면 흐름

```
홈 ─→ 업로드(STEP 01) ─→ 확인·입력(STEP 02) ─→ 게임 5문제 ─→ 결과(STEP 03) ─→ 추가 플레이(무제한)
                                                   │
                                                   └→ 내 퀴즈: 응답 통계 · 링크/스토리 공유 · 내 기록 링크 · 삭제
공유 링크(/q/퀴즈ID) ─→ 업로드 없이 그 퀴즈 하나 풀기 ─→ "나도 만들기"
내 기록 링크(/r/비밀값) ─→ 다른 브라우저(인스타 앱 ↔ 사파리)에서 내 기록 이어보기
```

## 2. 빠른 시작 (로컬)

Node.js 20 이상이 필요해요.

```bash
npm install
cp .env.example .env.local      # 키 채우기 (비워둬도 동작, 아래 참고)
npm run dev                     # http://localhost:3000
```

키를 비워두면:
- DB → 로컬 파일 `.data/db.json`
- 이미지 인식 → 꺼짐 ("직접 입력" 화면으로 진행)
- 오답 보기 → 참여자 데이터 + 예비 목록에서 고름

### 멤버 초기 문제 넣기

멤버 결산 데이터 `data/members.json` 은 **퀴즈 정답이 들어 있어서 저장소에 없어요.** 운영자에게 받아서 넣으세요.
형식은 [data/members.example.json](data/members.example.json) 참고.

```bash
npm run seed         # 없는 멤버 문제만 추가
npm run seed:reset   # 멤버 문제를 지우고 다시 넣기 (오답 보기를 고친 뒤)
npm run member-images          # 멤버 문제를 사진 문제로 (seed 다음에 실행)
npm run member-images -- --force   # 사진을 다시 만들기 (가릴 위치를 고친 뒤)
```

`member-images` 는 `data/members.json` 의 `source`(원본 캡처 파일 이름)를 저장소 **상위 폴더**에서 찾아요 (다른 폴더면 `--dir 폴더경로`). 원본은 올리지 않고 1위를 가린 사진만 저장해요.

`.env.local` 에 Supabase 키가 있으면 **운영 DB에 바로 들어가요.** 주의하세요.

## 3. 배포

| 항목 | 값 |
|---|---|
| 호스팅 | Vercel — 팀 `lab-chasm`, 프로젝트 `wrapped-game` |
| DB | Supabase (스키마: `supabase/schema.sql`) |
| AI | OpenAI API (기본 `gpt-6.1-sol`, `OPENAI_MODEL` 로 변경) |
| 저장소 | https://github.com/labchasm/wrapped_game |

**지금은 GitHub에 올려도 자동 배포되지 않아요.** (labchasm 조직에 Vercel GitHub 앱 허용이 필요 → [할일](docs/할일.md))
그 전까지는 Vercel CLI로 직접 배포합니다.

```bash
npm i -g vercel
vercel login
vercel link --project wrapped-game --scope lab-chasm
vercel deploy --prod --scope lab-chasm
```

환경변수(Vercel → Settings → Environment Variables, Production·Preview 둘 다):

| 이름 | 설명 |
|---|---|
| `OPENAI_API_KEY` | OpenAI API 키 (이미지 인식, 오답 보기 생성) |
| `OPENAI_MODEL` | 선택. 쓸 모델 이름 (비우면 `gpt-6.1-sol`) |
| `OPENAI_SERVICE_TIER` | 선택. `fast` 면 OpenAI Fast mode (더 빠르고 요금 2배) |
| `SUPABASE_URL` | Supabase 프로젝트 URL |
| `SUPABASE_SERVICE_ROLE_KEY` | service role 키. **서버 전용, 절대 공개 금지** |
| `RANK_MIN_PLAYERS` | 상위 N% 를 보여주기 시작하는 인원. 운영 30 |

처음부터 새로 만들 때: Supabase 프로젝트 생성 → SQL Editor 에서 `supabase/schema.sql` 실행 → 키를 Vercel과 `.env.local` 에 입력 → `npm run seed`.

## 4. 폴더 구조

```
app/
  page.js              홈
  upload/              플랫폼별 업로드 안내(예시 이미지) + 업로드. 올리기 전에 1600px JPEG로 줄임(Vercel 4.5MB 제한)
  confirm/             인식 결과 확인·수정 + 닉네임 + 동의 → 내 퀴즈 생성
  play/                첫 게임 5문제 → 이후 무제한 추가 플레이. 정답을 보는 동안 다음 문제(사진 포함)를 미리 받아둠
  result/              첫 게임 결과(스냅샷) + 현재 랭킹
  me/                  내 퀴즈 응답 통계, 공유(링크·스토리 이미지), 내 기록 링크, 삭제
  q/[id]/              공유 링크로 들어온 퀴즈
  r/[secret]/          내 기록 링크
  api/                 extract · quiz · game/next · answer · me · restore
  _components/         Top(상단 바) · Hero(흰 블록+일러스트) · QuizCard · Options(보기) · story(스토리 이미지)
  globals.css          디자인 전체 (색·폰트 변수는 맨 위 :root)
lib/
  store.js             저장소 (Supabase ↔ 로컬 JSON 자동 전환). 게임 로직은 이 파일 함수만 씀
  ai.js                OpenAI API: 결산 이미지 읽기, 오답 후보 생성
  clues.js · names.js  단서 만들기 · 이름 비교 (브라우저·서버 공용)
  masks.js             사진 문제에서 가릴 위치 (브라우저 미리보기·서버 공용)
  maskImage.js         서버: 멜론 카드 찾기, 가린 이미지 만들기(sharp)
  images.js            서버: 가린 이미지 저장·삭제(Supabase Storage), 이미지 서명
  songs.js             스포티파이 곡 아티스트를 애플 뮤직 검색으로 확인
  artists.js           아티스트 이름 정규화, 애플 뮤직 검색으로 고유 ID
  quiz.js              단서 만들기(1위 곡·앨범 가림), 오답 보기 고르기, 퀴즈 생성
  game.js              출제, 채점, 랭킹. 전체 퀴즈 목록·응답 수·랭킹은 서버에서 30초 캐시
  http.js · client.js  API 공통 처리 / 브라우저용 fetch 도우미
data/members.example.json   멤버 문제 형식 예시 (실제 members.json 은 git 제외)
public/brand/          랩캐즘 로고·에셋 일러스트 (Figma Branding-Lab)
public/examples/       업로드 안내 예시 (멤버 결산 캡처를 블러 처리)
public/fonts/          카트고딕 웹폰트 (한글 2,350자 서브셋, 웹 임베딩 허용 확인됨)
supabase/schema.sql    DB 스키마
scripts/seed-members.mjs   멤버 문제 등록
scripts/member-images.mjs  멤버 문제에 가린 사진 붙이기
```

## 5. 핵심 규칙

- **원본 이미지는 저장하지 않음.** 게임에는 **1위를 가린 사진**(사진 문제) 또는 텍스트로 다시 그린 단서(글자 문제)만 노출
- **사진 문제:** 플랫폼별로 가릴 위치를 미리 정해둠(`lib/masks.js`). 스포티파이 요약 카드·애플 리플레이는 9:16 공유 이미지일 때만, 멜론은 화면 캡처에서 카드 영역을 색으로 찾아서(`lib/maskImage.js`) 가림. 모양이 안 맞으면 글자 문제로. 확인 화면에서 미리보기를 보고 '글자로 내기'를 고를 수도 있음
  - 인식할 때 서버가 이미지에 서명 → 퀴즈 만들 때 같은 이미지를 다시 받아 가린 버전(폭 720px JPEG)만 Supabase Storage `quiz-images`(공개 버킷)에 저장. 내 데이터 삭제 시 같이 삭제
- **1위 아티스트의 곡·앨범은 ??? 로 가림.** 스포티파이 요약 카드엔 곡 아티스트가 없어서 AI가 추정 → 애플 뮤직 검색으로 확인 → 확인 화면에서 사용자가 수정. 추정값은 단서에 표시하지 않음
- **정답은 답하기 전 브라우저로 보내지 않음.** 채점은 서버에서
- **보기 4개는 퀴즈 생성 때 한 번 정해 저장.** 모두 같은 보기를 보고, 보기 ID로 집계
- **오답 보기:** 동시 청취 풀(다른 참여자 결산) 최대 1개 + AI 후보(애플 뮤직에서 실존 확인) + 예비 목록
- **첫 게임:** 5문제(문제가 5개 미만이면 있는 만큼). 멤버 문제도 다른 참여자와 똑같이 섞어서 냄 (화면에도 구분 표시 없음)
- **랭킹 점수 = 누적 정답 수 × 정답률** (일반 게임 응답만, 첫 게임 완료자만). 상위 N%는 랭킹 대상이 `RANK_MIN_PLAYERS`명 이상일 때 표시
- **공유 링크 응답**은 퀴즈 통계에만 반영, 랭킹에는 미반영
- **직접 입력·수정한 아티스트가 애플 뮤직에서 검색되지 않는 퀴즈**는 (AI가 사진에서 읽은 그대로인 이름은 검사 안 함, 서버 서명으로 구분) 일반 게임에 출제하지 않음(`playable=false`), 공유 링크로는 풀 수 있음. 못 찾은 이름은 `submissions.raw.review.unverified` 에 남김. 검색 제한으로 확인 못 한 경우는 제외하지 않음. 운영자가 확인 후 Supabase에서 `quizzes.playable` 을 true 로 바꾸면 출제됨
- **사용자 식별:** 회원가입 없이 httpOnly 쿠키 `wg_player`. 인스타 인앱 ↔ 사파리처럼 브라우저가 바뀌면 내 기록 링크(`/r/...`)로 복구
- **Supabase는 RLS를 켜고 정책을 두지 않음** → 모든 접근은 서버(service role)에서만
- **멤버 퀴즈는 익명**("이 리스너가 …" + "랩캐즘 멤버" 태그)

## 6. 디자인

랩캐즘 Figma **Branding-Lab** 가이드 기반. 규칙을 그대로 지키기보다 느낌을 살리는 쪽으로 정했어요.

- 색: BLACK `#101010` · GREEN `#18D85F`(주 강조) · BLUE `#1393FD` · RED `#FB2E46`(오답) · PINK `#EA69FF`
- 폰트: 영문 헤드라인 ANTON, 한글 헤드라인 카트고딕(NEXON Kart Gothic), 본문 Pretendard / Switzer
- 모서리는 전부 직각. 화면 위쪽에 가이드북 페이지 같은 흰 블록 + 에셋 일러스트(`Hero` 컴포넌트)
- 버튼은 직각 + 오프셋 그림자로 투박한 느낌

## 7. 데이터 분석

Supabase 대시보드 → Table Editor 에서 각 테이블을 CSV로 내려받으면 됩니다.
- `submissions` + `submission_items`: 실제 청취 데이터 (`consent_content = true` 인 것만 콘텐츠에 사용)
- `quiz_options` + `answers`: 어떤 보기가 나왔고 무엇을 골랐는지 (취향 인식 데이터)
- 랩캐즘 팔로워 체크: `submissions.raw` 안의 `follower: true` (확인 화면 "랩캐즘 팔로워입니다!", 기본 해제, 자기 신고라 실제 팔로우 여부는 모름). SQL Editor 에서 세기:
  `select count(*) from submissions where raw->>'follower' = 'true';`
- `events`: 방문·업로드·공유 같은 행동 기록 (성과 정리용). `name` 종류: `visit`(페이지 열람, `props` 에 유입 경로 `ref`·`utm_*`), `upload_pick`, `extract_ok`/`extract_fail`, `manual_input`, `quiz_created`, `story_make`, `share_click`(내 퀴즈 화면 "내 퀴즈 공유하기" 아이콘, `props.to`: `link`/`kakao`/`x`/`threads`), `link_copy`, `owner_link_copy`, `taste_start`, `share_answer`(친구 링크에서 답함), `cta_upload`("내 결산 올리고 시작하기" 누름, `props.from`: `shared`/`taste`), `data_delete`. 모든 기록에 접속 환경(`props.device`, 예: `iOS 18 · 인스타 앱`)이 붙음. `visitor` 는 브라우저별 임의 id라 결산을 안 올린 방문자도 셀 수 있음
  - 예) 날짜별 방문자 수: `select date(created_at), count(distinct visitor) from events where name='visit' group by 1 order by 1;`
  - 예) 유입 경로별 퀴즈 생성까지 간 비율은 `visitor` 로 `visit` 과 `quiz_created`(player_id → `players`) 를 이어서 봄
- **팀 성과 대시보드 (별도 사이트, `stats-site/` 폴더)**: 위 숫자(방문자, 업로드·친구 링크 퍼널, 유입 경로, 인식 성공률, 공유, 재방문, 기기)를 한 화면에서 봄. 랩캐즘 팀 내부용으로 게임 사이트와 따로 배포하고, 등록한 사람별 비밀번호로만 열림. 설정·배포 방법은 [stats-site/README.md](stats-site/README.md)
- `players.device`, `quizzes.device_key`: 접속 환경. IP 는 그대로 저장하지 않고 OS와 묶어 해시로만 저장
- 같은 결산 중복: `quizzes.duplicate_of` 가 있으면 먼저 올라온 같은 결산이 있다는 뜻 (일반 게임 출제 제외, 공유 링크로는 풀림)
