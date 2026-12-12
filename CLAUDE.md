# CLAUDE.md — AI 코딩 도구용 작업 안내

이 파일은 Claude Code, Codex 같은 AI 코딩 도구가 이 저장소에서 작업할 때 먼저 읽는 규칙이에요. 사람도 같은 규칙을 따릅니다.
Next.js 버전 관련 안내는 아래 AGENTS.md 에 있어요.

@AGENTS.md

## 프로젝트 한 줄 요약

LAB CHASM 2026 연말 결산 퀴즈 "GUESS MY NO.1." — 결산 캡처를 올리면 1위 아티스트를 가린 4지선다 퀴즈가 만들어지는 모바일 웹.
먼저 읽을 것: [README.md](README.md) → [docs/작업기록.md](docs/작업기록.md) → [docs/할일.md](docs/할일.md) → 필요하면 [docs/기획.md](docs/기획.md)

## 운영자와 소통

- **사용자에게 보이는 글은 전부 한국어.** 답변, 진행 메시지, 요약 모두. 코드·명령어·파일 이름만 원문
- 운영자는 개발자가 아니에요. 전문 용어는 풀어서, 화면 어디를 봐야 하는지 구체적으로
- 디자인 시안은 먼저 방향·레퍼런스를 묻고 시작 (임의로 컨셉을 여러 개 던지지 않기)
- 사용자에게 보이는 문구는 "AI 말투"를 피하고 짧게. 운영자가 다듬은 문구가 있으면 그대로 쓰기

## 절대 하지 말 것

- **`data/members.json` 을 커밋하지 않기** — 멤버 퀴즈 정답. `.gitignore` 에 있음. 저장소가 공개 상태일 수 있음
- **`.env.local` 이나 키 값을 출력·커밋하지 않기** — `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. 키 이름만 확인할 땐 값이 안 보이게
- **Supabase 키를 브라우저 코드에 넣지 않기** — DB 접근은 서버(`lib/store.js`)에서만. RLS 켜고 정책 없음
- **정답(`is_correct`)을 답하기 전에 브라우저로 보내지 않기** — `publicQuiz()` 를 거쳐서만 퀴즈를 내보냄
- **원본 결산 이미지를 저장하지 않기** — 1위 아티스트 사진이 들어 있음. 게임용으로는 서버에서 1위를 가린 버전(`lib/maskImage.js`)만 저장 (Supabase Storage `quiz-images`)
- **가릴 위치(`lib/masks.js`)를 바꾸면 실제 캡처로 확인하기** — 위치가 어긋나면 정답이 그대로 보임
- **멤버 결산 원본 이미지를 블러 없이 화면·저장소에 쓰지 않기**
- **운영 DB에 테스트 데이터를 남기지 않기** — `.env.local` 에 Supabase 키가 있으면 로컬 개발도 운영 DB를 씀. 테스트 후 지우거나, 키를 비우고 로컬 JSON 모드로 테스트. 운영자 데이터 삭제는 먼저 물어보기
- 운영자 허락 없이 `git push`, `vercel deploy --prod` 하지 않기

## 구조와 규칙

- **저장소 접근은 `lib/store.js` 함수만** (`insert`, `select`, `selectOne`, `update`, `remove`, `upsertIgnore`). Supabase가 없으면 `.data/db.json` 로 자동 전환되고, 로컬 모드는 UNIQUE·CASCADE를 흉내냄. 새 테이블을 만들면 `supabase/schema.sql` 과 `store.js` 의 `TABLES`·`UNIQUE`·`CASCADE` 도 같이 고치기
- **API는 `lib/http.js` 의 `route()` 로 감싸기** — 오류 처리와 `UserFacingError`(사용자에게 보여줄 한국어 메시지) 처리가 들어 있음
- **AI 호출은 `lib/ai.js` 에서만.** OpenAI Responses API, 모델은 환경변수 `OPENAI_MODEL`(기본 `gpt-6.1-sol`), 구조화 출력(`text.format` json_schema strict). 이미지는 긴 변 2048px·32px 칸 2500개 이하로 줄여 `detail: "original"` 로 보냄(좌표가 그 크기 기준). 이미지 인식 결과는 `cleanExtract()` 로 정리
- **아티스트 이름 비교는 `lib/artists.js` 의 `sameArtist`·`creditsInclude`** 사용 (대소문자·괄호·피처링 처리). 직접 문자열 비교하지 않기
- **1위를 가리는 규칙은 `lib/clues.js` 의 `buildClues()`** — 1위 아티스트 곡·앨범은 제목은 보이고 아티스트만 가림(`artist_masked`), 제목에 1위 이름이 있으면 줄 전체(`masked`). 추정 아티스트(`artist_guessed`)는 단서에 표시 안 함
- **사진 문제 가릴 위치는 `/api/extract` 에서 한 번 정해 서명** — 플랫폼 고정 위치(`lib/masks.js`) + AI가 준 1위 이름·사진 픽셀 좌표(`readWrappedImage` 의 `boxes`). 확인 화면 미리보기와 저장 이미지가 같은 `plan` 을 씀. 1위를 고치면 사진 문제는 꺼짐
- **브라우저·서버 공용 파일**(`lib/names.js`, `lib/clues.js`, `lib/masks.js`)에는 서버 전용 코드(store, fs, sharp)를 import 하지 않기
- **페이지는 클라이언트 컴포넌트 + API 호출** (`lib/client.js` 의 `api()`). `useEffect` 안에서 바로 `setState` 하면 ESLint(`react-hooks/set-state-in-effect`)가 막음 → `await` 뒤나 `setTimeout` 으로
- 사용자 식별은 httpOnly 쿠키 `wg_player` (값 = `players.secret`)
- **화면 문구는 `lib/i18n.js` 에서만** (한국어·영어 한 쌍). 화면에서는 `useT()` 의 `t("키")`, 줄바꿈·강조는 `<Rich>`(`app/_components/Lang.js`). 서버 오류는 한국어로 보내고 영어 화면에서 `lib/client.js` 가 바꿔 보여줌 → 새 오류 문구도 `lib/i18n.js` 오류 칸에 추가. 언어는 `proxy.js` 가 정함(주소 `?lang=` → 쿠키 `wg_lang` → 휴대폰 언어). 한영 비교표: `node scripts/i18n-doc.mjs`

## 디자인

- 색·폰트 변수는 `app/globals.css` 맨 위 `:root`. 하드코딩 대신 변수 사용 (`--green`, `--red`, `--black`, `--paper` …)
- 모서리는 직각(`border-radius` 0). 버튼은 `.btn`(초록, 오프셋 그림자) / `.btn.ghost`(테두리)
- 화면 위쪽 흰 블록은 `app/_components/Hero.js` (`art` 에 `public/brand/` 일러스트 이름)
- 영문 대형 제목 = `--font-head`(ANTON), 한글 헤드라인 = `--font-ko-head`(카트고딕), 본문 = `--font`
- 에셋은 늘리거나 변형하지 않기. 색은 브랜드 5색 안에서만
- 화면은 최대 폭 430px 모바일 기준. 확인할 땐 375px 폭에서

## 확인 방법

```bash
npm run lint      # ESLint (no-img-element 경고는 무시해도 됨)
npm run build     # 배포 전 빌드 확인
npm run dev       # 로컬 서버
```

- 화면을 바꿨으면 375px 폭에서 직접 열어 확인
- 내 퀴즈·결과 화면은 내 퀴즈가 있어야 보임 → 운영 DB에 테스트 데이터를 만들지 말고, 로컬 JSON 모드(키 비움)에서 확인하거나 브라우저에서 `/api/me` 응답을 가짜로 바꿔 확인
- 이미지 인식은 OpenAI API 비용이 들어요. 필요할 때만 호출

## 배포

- Vercel 팀 `lab-chasm`, 프로젝트 `wrapped-game`, 주소 https://wrapped-game-nu.vercel.app
- GitHub 자동 배포는 아직 연결 안 됨 → `vercel deploy --prod --scope lab-chasm` (운영자 허락 후)
- 환경변수는 Vercel에 등록돼 있음. 바꿀 땐 `vercel env add 이름 production --force` (값은 출력하지 않게 표준입력으로)
