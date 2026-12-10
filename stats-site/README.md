# GUESS MY NO.1. 팀 성과 대시보드

랩캐즘 팀끼리 성과를 보는 별도 사이트예요. 게임 사이트와 같은 Supabase DB를 **읽기만** 합니다.
게임 사이트에는 링크가 없고, 검색엔진에도 안 나오고, 등록한 비밀번호가 있어야 숫자가 보여요.

## 보는 것

방문자, 업로드 퍼널, 친구 링크 퍼널, 유입 경로, 사진 인식 성공률, 올라온 결산(플랫폼·사진 문제·중복·동의·팔로워),
공유 행동, 링크가 많이 열린 퀴즈, 게임(완료·평균 정답·정답률·답 고르는 시간), 재방문, 기기·나라.
랩캐즘 멤버와 배포 확인용 기록(`/deploy-check`)은 빼고 셉니다. 계산은 `lib/stats.js`.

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
