# GUESS MY NO.1. 팀 성과 대시보드

랩캐즘 팀끼리 성과를 보는 별도 사이트예요. 게임 사이트와 같은 Supabase DB를 읽고, **신고된 문제 고치기**만 DB에 써요 (아래).
게임 사이트에는 링크가 없고, 검색엔진에도 안 나오고, 등록한 비밀번호가 있어야 숫자가 보여요.

## 보는 것

방문자, 업로드 퍼널, 친구 링크 퍼널, 유입 경로, 사진 인식 성공률, 올라온 결산(플랫폼·사진 문제·중복·동의·팔로워),
공유 행동, 링크가 많이 열린 퀴즈, 게임(완료·평균 정답·정답률·답 고르는 시간), 재방문, 기기·나라.
랩캐즘 멤버와 배포 확인용 기록(`/deploy-check`)은 빼고 셉니다. 계산은 `lib/stats.js`.

## 신고된 문제 고치기

'신고' 칸에서 퀴즈 이름을 누르면 정답, 신고 내용('기타'에 적은 글 포함), 지금 나가는 사진이 보여요. 할 수 있는 것:

- 사진 대신 글자형으로 내기 / 사진으로 되돌리기 (되돌리면 그때부터 신고 수를 0부터 다시 셈)
- 사진 위에 손가락으로 네모를 그려 더 가리기 (원래 사진은 남겨 둬서 되돌릴 수 있음)
- 잘못 읽힌 단서 글자 고치기 (1위 칸은 안 나옴, 정답이 들어가면 저장 안 됨)
- 일반 게임에서 빼기 / 다시 넣기 (친구 링크로는 계속 풀 수 있음)
- 처리 완료 (메모 선택) → 그 뒤 신고만 '새 신고'로 셈

한 일은 전부 `events` 에 `admin_quiz` 로, 고친 사람(STATS_KEY 의 이름)·고치기 전 값과 함께 남고, '고친 기록'에서 나중에 한 것부터 되돌릴 수 있어요. 코드는 `lib/admin.js`.
고칠 수 있는 사람을 줄이려면 `STATS_EDITORS=윤지,은성` (STATS_KEY 의 이름과 같게). 없으면 비밀번호 있는 사람 모두 고칠 수 있어요.

## 처음 배포 (한 번만)

```bash
cd stats-site
npm ci
vercel link --scope lab-chasm      # 새 프로젝트 이름: wrapped-stats (게임 프로젝트와 다른 이름)
# 환경변수 3개 (값은 화면에 안 나오게 표준입력으로)
vercel env add SUPABASE_URL production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add STATS_KEY production
vercel deploy --prod --scope lab-chasm
```

- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: 게임 사이트와 같은 값
- `STATS_KEY`: 볼 사람의 비밀번호. 사람마다 따로 주려면 `윤지:비번1,민수:비번2` (이름은 메모용, 비번 6자 이상)

## 사람 추가·빼기

`STATS_KEY` 를 새 목록으로 바꾸고 다시 배포:

```bash
vercel env add STATS_KEY production --force
vercel deploy --prod --scope lab-chasm
```

## 로컬에서 보기

게임 폴더에서 로컬 JSON 모드로 만든 `.data/db.json` 을 읽어 볼 수 있어요 (운영 DB 안 씀).

```bash
cd stats-site
STATS_KEY=test-pass LOCAL_DB=../.data/db.json npm run dev   # http://localhost:3100
```

## 인스타에서 어디로 들어왔는지 나눠 보기

랩캐즘 인스타에 게임 링크를 올릴 때 주소 끝에 아래처럼 붙이면 대시보드 "유입 경로"에 따로 세어져요.

| 올리는 곳 | 붙일 주소 |
| --- | --- |
| 스토리 링크 스티커 | `https://www.wrapped-game.com/?utm_source=instagram&utm_medium=story` |
| 프로필 링크(링크트리) | `https://www.wrapped-game.com/?utm_source=instagram&utm_medium=bio` |
| 게시물 캡션·댓글 | `https://www.wrapped-game.com/?utm_source=instagram&utm_medium=post` |
| DM | `https://www.wrapped-game.com/?utm_source=instagram&utm_medium=dm` |

스토리를 여러 개 올리면 `&utm_campaign=story1` 처럼 이름을 더 붙여 구분할 수 있어요. 붙이지 않은 링크로 인스타 앱 안에서 들어오면 "인스타그램 · 어디서 왔는지 모름"으로 잡혀요.

## 친구 공유로 들어온 경우

게임의 공유 버튼이 링크에 `utm_medium=share&utm_source=kakao|threads|x|story|copy` 를 붙이면 "유입 경로"에 "친구 공유 · 카카오톡"처럼 잡혀요. 표시가 없고 이전 사이트 정보도 없으면, 열린 앱(카카오톡·스레드·페이스북·인스타 앱 안)으로 추정해서 보여줘요. "링크가 많이 열린 퀴즈"의 "퀴즈 만듦"은 그 퀴즈 링크로 처음 와서 자기 퀴즈까지 만든 사람 수예요.

추가 지표와 UTM 규칙: [분석 v2](../docs/analytics-v2.md).
