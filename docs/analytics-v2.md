# 분석 v2 (2026-12-12)

## GA4 연결

- 웹 스트림: `https://www.wrapped-game.com/`
- 환경변수: `NEXT_PUBLIC_GA_ID` (GA4 측정 ID, `G-`로 시작). 운영 배포 환경에 등록해야 태그가 켜짐.
- 화면 조회는 클라이언트 라우트 변경 때 직접 `page_view`를 보냄. 자동 페이지 조회와 중복되지 않게 GA4 웹 스트림의 향상된 측정에서 **브라우저 기록 이벤트 기반 페이지 변경**을 끈다.
- GA4에는 경로 템플릿(`/q/[id]`, `/r/[redacted]`)만 전송하고, 퀴즈 ID·세션 ID·시도 ID·정답·아티스트·닉네임·쿼리 문자열은 보내지 않는다. `utm_source`, `utm_medium`, `utm_campaign`만 정리해 보존한다.
- 자체 `events` 저장용 데이터와 별도 허용 목록을 사용한다. `lib/ga4.js`에서 정의한 이벤트·매개변수만 전송한다.
- 로컬 개발에서는 `debug_mode`를 자동으로 켜 DebugView에서 확인한다. 운영 도메인에서는 꺼진다.

기존 events 테이블을 재사용하며 마이그레이션 없음. 운영 DB에 테스트 데이터를 쓰지 않는다.
방문자는 브라우저 localStorage UUID, 세션은 탭 sessionStorage UUID. 실제 사람 수/30분 세션과 다름.
UTM: 공식 주소 https://www.wrapped-game.com/ 에 utm_source=instagram, medium=story/bio/post 등; 다른 공식 채널은 source=kakao/x/threads/youtube/tiktok, medium=social. campaign은 64자 이내 영문·숫자·하이픈·밑줄. 개인정보를 캠페인명에 넣지 않기.
친구 공유는 기존 medium=share, source=kakao/story/x/threads/copy. 공유 링크 클릭이 아닌 최초 방문 기준으로 유입 집계.
SDK 호출/작성창 열기 요청/복사/저장 요청은 실제 발송과 다름. share_attempt 및 기존 종료 이벤트는 attempt_id로 중복 제거. 이전 기록은 종료 이벤트 기준.
신규 이벤트(event_version=2): platform_select, extract_start, confirm_edit_summary, quiz_submit, quiz_create_result, question_view, question_answer, question_error, question_empty, image_zoom, taste_complete, result_view, my_quiz_view, quiz_preview_open, quiz_format_change, restore_result, share_attempt.
기존 extract_ok/fail, upload_pick, manual_input, story_make, share_click 등 보강. 인식 처리시간은 이미지 준비부터 응답 수신까지; 응답 소요시간은 문제 로드~채점 응답 포함. 수정 여부는 원문 없이 수치로만. 신규 지표는 관측 시작 이후의 기록이며 과거 미수집을 0으로 해석하지 않음.
대시보드 순차 퍼널은 v2 최초 방문 브라우저만 대상, 이벤트 수신 시각 순서. 수신 지연/누락으로 과소집계 가능. 공유 결과·유입은 채널 단위 비교이며 개별 공유의 인과적 기여도 아님. 관측 확산 비율은 동일 코호트 K-factor가 아님.
개인 복원 경로는 클라이언트/서버 양쪽에서 /r/[redacted]로 치환. 분석 props 허용 목록 적용. 기존 DB 기록을 수정·삭제하지 않음. 과거 비밀 경로는 대시보드 집계에서 치환. 미연결 내부 이용자는 완전하게 제외할 수 없음.
기존 기간 버튼은 일별 차트 기간만 변경. 신규 상세 분석은 전체 기간. 기간/플랫폼/채널별 전체 코호트 필터 및 동기간 K-factor, 대규모 DB 집계는 후속 과제.
