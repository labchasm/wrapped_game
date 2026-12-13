// 화면 문구 한국어·영어 목록 (브라우저·서버 공용. 서버 전용 코드 import 금지)
// 문구를 고칠 땐 여기만 고치면 됨. 한영 비교 문서도 이 파일에서 만듦(scripts/i18n-doc.mjs)
// {이름} = 실제 값이 들어갈 자리, \n = 줄바꿈, *글자* = 강조(초록 밑줄·영문 서체 등 화면마다 다름)
// 고정: LAB CHASM, GUESS MY NO.1., 플랫폼 이름, 아티스트·곡 이름은 두 언어 모두 원문

export const LANGS = ["ko", "en"];
export const DEFAULT_LANG = "ko";
export const LANG_COOKIE = "wg_lang";
export const normLang = (v) => (LANGS.includes(v) ? v : null);

// 휴대폰·브라우저 언어 설정(Accept-Language)으로 처음 언어 정하기: 한국어가 아니면 영어
export function langFromAccept(header) {
  const first = String(header || "").split(",")[0].trim().toLowerCase();
  if (!first) return DEFAULT_LANG;
  return first.startsWith("ko") ? "ko" : "en";
}

export const SECTIONS = [
  ["common", "공통 (맨 위·링크 미리보기·여러 화면)"],
  ["home", "홈 화면"],
  ["upload", "01 업로드 화면"],
  ["confirm", "02 확인 화면"],
  ["game", "게임·맛보기·친구 퀴즈 화면"],
  ["result", "결과 화면"],
  ["me", "내 퀴즈 화면"],
  ["share", "공유 버튼·스토리 이미지"],
  ["error", "오류·안내 메시지"],
];

const E = {};
const e = (key, section, where, ko, en) => (E[key] = { section, where, ko, en });

// ---------- 공통 ----------
e("lang_switch", "common", "맨 위 오른쪽 언어 버튼 (읽어주기용 이름)", "언어 바꾸기", "Change language");
e("meta_desc", "common", "탭·링크 미리보기 설명 (홈)", "내가 올해 가장 많이 들은 아티스트, 다른 사람이 맞힐 수 있을까?", "Can anyone guess my favorite artist of the year?");
e("share_title", "common", "친구 퀴즈 링크 미리보기 제목·공유 문구", "내 연말결산 1위 아티스트 맞혀봐!", "Guess my No.1 artist of the year!");
e("share_desc", "common", "친구 퀴즈 링크 미리보기 설명", "1위가 가려진 연말 결산을 보고 맞혀보세요", "My top artist is covered in my year-end recap. Can you guess who it is?");
e("hero_title", "common", "홈·친구 퀴즈 오류 화면 큰 제목", "음악 연말결산\n취향 감별 *Quiz*", "WHO'S MY\nNO.1 ARTIST?");
e("hero_lead", "common", "큰 제목 아래 문장", "내가 올해 가장 많이 들은 아티스트,\n다른 사람이 맞힐 수 있을까?", "Can anyone guess\nmy favorite artist of the year?");
e("loading", "common", "불러오는 동안", "불러오는 중…", "Loading…");
e("picking", "common", "문제 고르는 동안", "문제를 고르는 중…", "Finding a quiz…");
e("follow_title", "common", "인스타 팔로우 카드 제목", "씬을 깊게, 음악을 넓게", "Deep into the scene, wide into music");
e("follow_btn", "common", "인스타 팔로우 카드 버튼", "인스타그램 팔로우하기", "Explore the Korean indie scene with LAB CHASM");
e("make_quiz", "common", "내 퀴즈 만들기 버튼 (홈·확인 화면)", "내 퀴즈 만들기", "Make my own");
e("make_own", "common", "나도 퀴즈 만들어보기 버튼 (친구 퀴즈·맛보기)", "나도 퀴즈 만들어보기", "Make my own");
e("my_score", "common", "내 점수 버튼 (홈·문제 다 푼 화면)", "내 점수 · 랭킹", "My score & rank");
e("share_my_quiz", "common", "내 퀴즈 공유하기 (홈 단계·내 퀴즈·문제 다 푼 화면)", "내 퀴즈 공유하기", "Share my quiz");
e("close", "common", "닫기", "닫기", "Close");
e("retry", "common", "다시 시도 버튼", "다시 시도", "Try again");
e("go_home", "common", "처음으로 버튼 (이어보기 링크 오류)", "처음으로", "Back to homepage");
e("restore_loading", "common", "이어보기 링크 열 때", "내 기록을 불러오는 중…", "Restoring your progress…");

// ---------- 홈 ----------
e("home_view_share", "home", "내 퀴즈가 있을 때 첫 버튼", "내 퀴즈 응답 보기 · 공유하기", "View and share my quiz");
e("home_keep_playing", "home", "게임 버튼 (5문제 다 푼 뒤)", "계속 플레이하기", "Keep playing");
e("home_resume", "home", "게임 버튼 (풀다 만 경우)", "게임 이어하기", "Resume game");
e("home_guess", "home", "게임 버튼 (아직 안 푼 경우)", "다른 사람 1위 맞히기", "Guess other people's top artists");
e("home_taste", "home", "처음 온 사람 두 번째 버튼", "다른 사람 퀴즈 먼저 풀어보기", "Try a few quizzes first");
e("home_intro", "home", "흐르는 띠 아래 문장", "내 연말 결산을 올리고, 다른 리스너의 1위도 맞혀보세요.", "Upload your year-end recap and guess other people's top artists too.");
e("step1_t", "home", "단계 01 제목", "내 연말 결산 올리기", "Upload your recap");
e("step2_d", "home", "단계 02 설명", "친구들은 내 1위를 맞힐 수 있을까?", "Share your quiz and see who gets your top artist right.");
e("step3_t", "home", "단계 03 제목", "다른 사람의 1위 맞히기", "Guess other people's top artists");
e("step3_d", "home", "단계 03 설명", "원할 때 언제든 · 5문제 풀면 랭킹까지", "Anytime · Answer 5 to get ranked");

// ---------- 업로드 ----------
e("up_title", "upload", "01 제목", "연말 결산 이미지 올리기", "Upload your recap screenshot");
e("up_sub", "upload", "01 제목 아래", "이용하는 음악 앱의 결산 이미지를 올려주세요!", "Upload the year-end recap from the music app you use.");
e("up_where_spotify", "upload", "Spotify 탭: 어떤 화면인지", "Wrapped 마지막의 요약 카드", "The summary card at the end of Wrapped");
e("up_where_apple", "upload", "Apple Music 탭: 어떤 화면인지", "리플레이 메인 요약 화면", "The main Replay summary screen");
e("up_where_melon", "upload", "Melon 탭: 어떤 화면인지", "MY RECORD의 ‘나의 최애 아티스트 TOP5’ 카드", "The ‘나의 최애 아티스트 TOP5’ card in MY RECORD");
e("up_where_youtube", "upload", "YouTube Music 탭: 어떤 화면인지", "리캡의 ‘가장 즐겨 들은 아티스트’ 화면", "The top artists screen in your Recap");
e("need_artists5", "upload", "필요한 정보 (Spotify·Melon)", "최애 아티스트 1~5위", "Top artists #1–5");
e("need_songs5", "upload", "필요한 정보 (Spotify)", "최애 곡 1~5위", "Top songs #1–5");
e("need_minutes", "upload", "필요한 정보 (Spotify·Apple Music)", "총 청취 시간(분)", "Total minutes listened");
e("need_genre", "upload", "필요한 정보 (Spotify)", "최애 장르", "Top genre");
e("need_ap_artists", "upload", "필요한 정보 (Apple Music)", "가장 많이 들은 아티스트 1~3위", "Top artists #1–3");
e("need_ap_songs", "upload", "필요한 정보 (Apple Music)", "가장 많이 들은 노래 1~3위", "Top songs #1–3");
e("need_ap_albums", "upload", "필요한 정보 (Apple Music)", "가장 많이 들은 앨범 1~3위", "Top albums #1–3");
e("need_temp", "upload", "필요한 정보 (Melon)", "아티스트별 최애 온도(°)", "Fan temperature (°) for each artist");
e("need_yt_artists", "upload", "필요한 정보 (YouTube Music)", "가장 즐겨 들은 아티스트 1~5위", "Top artists #1–5");
e("up_example_alt", "upload", "예시 사진 설명 (읽어주기용)", "{platform} 예시 화면 (내용은 가려짐)", "{platform} example (details blurred)");
e("up_green", "upload", "예시 옆 안내", "초록 박스 안 정보가 보이면 돼요", "Make sure everything in the green boxes is visible.");
e("up_need3", "upload", "예시 옆 안내", "1~3위 아티스트는 꼭 보여야 해요.", "Your top 3 artists must be visible.");
e("up_pick", "upload", "이미지 고르기 버튼", "이미지 업로드하기", "Upload image");
e("up_change", "upload", "이미지 고른 뒤 버튼", "다른 이미지로 변경하기", "Choose a different image");
e("up_title2", "upload", "02 제목", "결산 입력하기", "Fill in your recap");
e("up_submit", "upload", "02 버튼", "결산 입력하기", "Read my recap");
e("up_reading", "upload", "02 버튼 (읽는 중)", "결산 정보 읽는 중…", "Reading your recap…");
e("up_need_file", "upload", "02 버튼 (이미지 없을 때)", "이미지를 먼저 올려주세요.", "Please upload an image first.");
e("up_privacy", "upload", "02 아래 안내", "원본 이미지는 저장하지 않으며, 1위를 가린 이미지만 퀴즈에 사용해요. 결산 정보 인식에는 OpenAI를 이용해요.", "We don't save your original screenshot. Only the version with your top artist covered is used in your quiz. We use OpenAI to read your recap.");
e("up_manual", "upload", "직접 입력 링크", "이미지 없이 직접 입력할래요", "I'll type it in instead");
e("up_read1", "upload", "읽는 중 화면 (0초)", "캡처를 읽고 있어요", "Reading your screenshot");
e("up_read2", "upload", "읽는 중 화면 (3초)", "아티스트·곡을 찾고 있어요", "Finding artists and songs");
e("up_read3", "upload", "읽는 중 화면 (6초)", "1위 아티스트를 가리고 있어요.", "Covering your top artist");
e("up_read4", "upload", "읽는 중 화면 (9초)", "거의 다 됐어요", "Almost done");
e("up_wait", "upload", "읽는 중 화면 아래", "10초 정도 걸려요. 화면을 닫지 말아주세요.", "This takes about 10 seconds. Please keep this screen open.");

// ---------- 확인 ----------
e("cf_title_ai", "confirm", "제목 (사진으로 읽었을 때)", "내 연말 결산이 잘 입력됐나요?", "Check your recap");
e("cf_title_manual", "confirm", "제목 (직접 입력)", "내 결산을 입력해 주세요", "Fill in your recap");
e("cf_sub_ai", "confirm", "제목 아래 (사진으로 읽었을 때)", "실제 결산과 다른 내용이 있다면 수정해 주세요. 1위 아티스트가 내 퀴즈의 정답이 돼요.", "Check the names and rankings against your recap. Your top artist will be the answer to your quiz.");
e("cf_sub_manual", "confirm", "제목 아래 (직접 입력)", "1위 아티스트가 내 퀴즈의 정답이 돼요.", "Your top artist will be the answer to your quiz.");
e("cf_platform", "confirm", "플랫폼 칸", "플랫폼", "Platform");
e("cf_artists", "confirm", "아티스트 칸 제목", "*최애 아티스트", "*Top artists");
e("req", "confirm", "칸 제목 옆", "(필수)", "(required)");
e("opt", "confirm", "칸 제목 옆", "(선택)", "(optional)");
e("ph_req", "confirm", "아티스트 1~3위 입력칸 흐린 글씨", "필수", "Required");
e("ph_opt", "confirm", "아티스트 4~5위 입력칸 흐린 글씨", "선택", "Optional");
e("cf_songs", "confirm", "곡 칸 제목", "최애 곡", "Top songs");
e("ph_song", "confirm", "곡 입력칸 흐린 글씨", "곡 제목", "Song title");
e("ph_artist", "confirm", "아티스트 입력칸 흐린 글씨", "아티스트", "Artist");
e("ph_unknown", "confirm", "아티스트를 못 찾은 곡 흐린 글씨", "모름", "Unknown");
e("cf_check_none", "confirm", "Spotify 곡 아래 표시", "찾지 못함", "Artist not found");
e("cf_check_ai", "confirm", "Spotify 곡 아래 표시", "AI 추정(확인 못 함)", "AI guess (unverified)");
e("cf_auto_artist", "confirm", "Spotify 곡 칸 아래 안내", "곡 제목을 바탕으로 아티스트명을 자동으로 입력했어요. 실제 정보와 다르다면 수정해 주세요.", "We filled in the artists based on the song titles. Fix any that are wrong.");
e("cf_albums", "confirm", "앨범 칸 제목", "최애 앨범", "Top albums");
e("ph_album", "confirm", "앨범 입력칸 흐린 글씨", "앨범", "Album");
e("cf_minutes", "confirm", "청취 시간 칸", "총 청취 시간(분)", "Listening time (minutes)");
e("cf_genre", "confirm", "장르 칸", "최애 장르", "Top genre");
e("cf_photo_title", "confirm", "PHOTO. 칸 제목", "다른 사람에게 보이는 내 문제", "What others will see");
e("cf_as_photo", "confirm", "PHOTO. 칸 버튼", "사진으로 내기", "Use photo");
e("cf_as_text", "confirm", "PHOTO. 칸 버튼", "글자로 내기", "Use text");
e("cf_photo_note", "confirm", "PHOTO. 칸 안내 (사진)", "1위 아티스트의 이름은 초록색으로, 사진은 검은색으로 가려져 있어요. 정답이 노출된다면 '글자로 내기'를 선택해 주세요.", "Check that your top artist's name and photo are covered. If you can still spot the answer, switch to text clues.");
e("cf_text_note", "confirm", "PHOTO. 칸 안내 (글자)", "결산 사진 대신 아티스트명과 곡 제목으로 문제를 내요.", "Players will see a list of artists and tracks as clues instead of the covered photo.");
e("cf_nick", "confirm", "닉네임 칸", "닉네임 또는 인스타 ID (선택)", "Nickname or Instagram ID (optional)");
e("cf_nick_ph", "confirm", "닉네임 입력칸 흐린 글씨", "예: labchasm", "e.g. labchasm");
e("cf_nick_note", "confirm", "닉네임 칸 아래", "퀴즈에 ‘@닉네임 님의 1위는?’으로 표시돼요. 미입력 시 익명으로 출제돼요.", "Your quiz shows this name as @nickname. Leave it blank to keep your quiz anonymous.");
e("cf_follower", "confirm", "팔로워 체크", "랩캐즘 팔로워입니다!", "I follow LAB CHASM!");
e("cf_follower_note", "confirm", "팔로워 체크 옆 작은 글씨", "랩캐즘 팔로워 연말 결산 콘텐츠를 만들 예정이에요.", "We're making a year-end roundup of what our followers listened to.");
e("cf_agree_req", "confirm", "필수 동의 (앞에 굵게 (필수))", "입력한 청취 정보를 저장하고 내 퀴즈를 만드는 데 동의해요.", "I agree to let LAB CHASM store my listening data and use it to create my quiz.");
e("cf_agree_game", "confirm", "선택 동의 1", "(선택) 내 결산(1위를 가린 사진 포함)을 다른 참여자의 게임 문제로 내는 데 동의해요.", "(Optional) I agree to let LAB CHASM include my recap (the screenshot with my top artist covered) in the main game, so it can be used as a quiz for other players.");
e("cf_agree_content", "confirm", "선택 동의 2", "(선택) 랩캐즘 연말 콘텐츠의 익명 통계로 쓰는 데 동의해요.", "(Optional) I agree to let LAB CHASM include my recap data in anonymous statistics for its year-end roundup.");
e("cf_privacy", "confirm", "동의 아래 안내", "계정 정보는 받지 않아요. 원본 사진은 저장하지 않고 1위를 가린 사진만 저장해요. 내 퀴즈 화면에서 언제든 삭제할 수 있어요.", "We don't collect your account details or save your original screenshot. We only save the version with your top artist covered. You can delete your data anytime from My Quiz.");
e("cf_err_agree", "confirm", "필수 동의 안 하고 누르면", "필수 동의에 체크해 주세요.", "Please check the required box.");
e("cf_err_artists", "confirm", "아티스트 3명 안 채우고 누르면", "1~3위 아티스트는 꼭 입력해 주세요.", "Please fill in your top 3 artists.");
e("cf_making", "confirm", "만들기 버튼 (만드는 중)", "퀴즈 만드는 중…", "Making your quiz…");

// ---------- 게임·맛보기·친구 퀴즈 ----------
e("qc_who_nick", "game", "문제 제목 속 사람 (닉네임 있을 때)", "@{nick} 님이", "@{nick}");
e("qc_who_anon", "game", "문제 제목 속 사람 (닉네임 없을 때)", "이 리스너가", "this listener");
e("qc_title", "game", "문제 제목", "{who} 2026년에 *가장 많이* 들은 아티스트는?", "Who did {who} play *the most* in 2026?");
e("qc_img_alt", "game", "사진 문제 사진 설명 (읽어주기용)", "1위를 가린 결산 화면", "Recap with the top artist covered");
e("qc_img_hint", "game", "사진 문제 사진 아래", "사진을 누르면 확대해서 볼 수 있어요. 아래에서 정답을 골라주세요.", "Tap the photo to zoom in. Pick your answer below.");
e("qc_zoom", "game", "사진 크게 보기 (읽어주기용)", "결산 사진 크게 보기", "Recap photo, zoomed in");
e("qc_artists", "game", "글자 문제 A 칸", "최애 아티스트", "Top artists");
e("qc_songs", "game", "글자 문제 B 칸", "최애 곡", "Top songs");
e("qc_temp_note", "game", "멜론 문제 온도 설명", "° = 멜론 최애 온도 (높을수록 더 좋아하는 아티스트)", "° = Melon fan temperature (higher means a bigger fan)");
e("qc_minutes", "game", "청취 시간 칸", "총 청취 시간", "Minutes listened");
e("qc_min_unit", "game", "청취 시간 단위", "분", "min");
e("qc_genre", "game", "장르 칸", "최애 장르", "Top genre");
e("qc_masked", "game", "곡 제목을 가렸을 때", "제목에 1위 아티스트가 있어 가렸어요", "covered because the title gives away the top artist");
e("opt_grading", "game", "보기 누른 직후 (읽어주기용)", "채점 중", "Checking");
e("opt_dist", "game", "답한 뒤 보기 아래", "지금까지 {n}명이 참여했어요. 각 보기의 선택 비율을 확인해 보세요.", "{n} people have played so far. See how everyone answered.");
e("right", "game", "맞혔을 때 (게임·맛보기)", "정답이에요!", "You got it!");
e("wrong", "game", "틀렸을 때 (게임·맛보기)", "아쉬워요! 정답은 {answer}", "Not quite! The answer is {answer}");
e("shared_right", "game", "맞혔을 때 (친구 퀴즈)", "정답! 취향을 꿰뚫고 있네요", "Correct! You really know their taste");
e("shared_wrong", "game", "틀렸을 때 (친구 퀴즈)", "땡! 정답은 {answer}", "Nope! It's {answer}");
e("next", "game", "다음 문제 버튼", "다음 문제", "Next question");
e("taste_next", "game", "맛보기 다음 문제 버튼", "다음 문제 ({n} / {total})", "Next question ({n} / {total})");
e("see_result", "game", "5번째 문제 뒤 버튼", "결과 보기", "See my results");
e("stop_rank", "game", "추가 문제 중 버튼", "그만하고 랭킹 보기", "Stop here and see my rank");
e("play_all_done", "game", "문제 다 푼 화면 제목", "준비된 문제를 모두 풀었어요!", "You've played every quiz we have!");
e("play_none", "game", "풀 문제가 없을 때 제목", "아직 풀 수 있는 문제가 없어요", "No quizzes to play yet");
e("play_empty_note", "game", "문제 다 푼 화면 설명", "새 참여자가 결산을 올리면 문제가 늘어나요. 내 퀴즈를 공유해서 문제를 늘려주세요!", "New quizzes appear as more people join. Share your quiz to bring more in!");
e("taste_note", "game", "맛보기 맨 위", "업로드 없이 맛보기 · 다른 리스너의 1위를 맞혀보세요", "Quick try, no upload · Guess other people's top artists");
e("taste_your_turn", "game", "맛보기 끝 YOUR TURN 칸", "이번엔 내 차례! 내 연말 결산을 올리면 친구들이 내 1위를 맞혀요. 문제도 계속 풀 수 있어요.", "Your turn! Upload your recap and see if your friends can guess your top artist. You can keep playing too.");
e("shared_your_turn", "game", "친구 퀴즈 답한 뒤 YOUR TURN 칸", "내 결산을 올리면 친구들에게 내 1위 퀴즈를 낼 수 있어요.", "Upload your recap and quiz your friends on your top artist.");
e("shared_more", "game", "친구 퀴즈 답한 뒤 두 번째 버튼", "다른 사람 문제 더 풀어보기", "Play more quizzes");
e("shared_gone", "game", "친구 퀴즈 오류 뒤에 붙는 말", "삭제됐거나 주소가 잘못된 것 같아요.", "It may have been deleted, or the link is wrong.");
e("shared_go", "game", "친구 퀴즈 오류 화면 버튼", "GUESS MY NO.1. 하러 가기", "Play GUESS MY NO.1.");
e("rp_link", "game", "문제 아래 신고 링크", "문제가 이상해요", "Something looks off");
e("rp_q", "game", "신고 칸 질문", "어떤 점이 이상한가요?", "What's wrong?");
e("rp_visible", "game", "신고 이유", "정답이 보여요", "I can see the answer");
e("rp_misread", "game", "신고 이유", "글자가 잘못 읽혔어요", "Some text was read wrong");
e("rp_other", "game", "신고 이유", "기타", "Something else");
e("rp_detail_ph", "game", "기타 직접 입력 칸 안내", "어떤 점이 이상한지 알려 주세요", "Tell us what's wrong");
e("rp_send", "game", "기타 직접 입력 보내기 버튼", "보내기", "Send");
e("rp_done", "game", "신고한 뒤", "신고했어요. 확인해 볼게요!", "Thanks! We'll take a look.");

// ---------- 결과 ----------
e("rs_not_done", "result", "첫 게임 안 끝났을 때 제목", "아직 첫 게임을 마치지 않았어요", "You haven't finished your first game yet");
e("rs_go", "result", "첫 게임 안 끝났을 때 버튼", "게임하러 가기", "Go play");
e("rs_label", "result", "흰 블록 작은 제목", "03. RESULT · 첫 게임", "03. RESULT · FIRST GAME");
e("rs_correct", "result", "점수 아래", "문제 정답", "correct");
e("rs_label_more", "result", "흰 블록 작은 제목 (문제를 더 푼 뒤)", "03. RESULT · 누적", "03. RESULT · TOTAL");
e("rs_correct_more", "result", "점수 아래 (문제를 더 푼 뒤)", "지금까지 푼 문제 정답", "correct so far");
e("rs_top", "result", "점수 아래 큰 문장 (상위 % 있을 때)", "당신의 음악 취향 추리력은 참여자 중 *상위 {p}%*입니다.", "Your taste-guessing skills rank in the *top {p}%* of players.");
e("rs_msg_hi", "result", "상위 % 없을 때 (80% 이상 맞힘)", "취향 읽는 귀가 남다르네요!", "You've got a real ear for other people's taste!");
e("rs_msg_mid", "result", "상위 % 없을 때 (50% 이상)", "꽤 잘 맞혔어요. 조금만 더 하면 상위권!", "Nice guessing! A few more and you'll be near the top.");
e("rs_msg_lo", "result", "상위 % 없을 때 (50% 미만)", "남의 취향은 역시 어렵죠. 더 풀면서 감을 잡아봐요!", "Other people's taste is hard to read. Keep playing and you'll get the hang of it!");
e("rs_rank_title", "result", "RANK. 칸 제목", "지금 내 순위", "My rank right now");
e("rs_rank", "result", "순위 숫자", "{rank}위", "#{rank}");
e("rs_of", "result", "순위 옆 전체 인원", " / {n}명", " / {n}");
e("rs_details", "result", "점수 자세히 보기 (접힘)", "점수 자세히 보기", "Score details");
e("rs_top_label", "result", "점수 자세히: 상위", "상위", "Top");
e("rs_total_correct", "result", "점수 자세히: 누적 정답", "누적 정답", "Total correct");
e("rs_score", "result", "점수 자세히: 랭킹 점수", "랭킹 점수", "Ranking score");
e("rs_avg", "result", "점수 자세히: 평균", "전체 평균 정답률", "Average accuracy");
e("rs_score_note", "result", "점수 자세히 아래", "랭킹 점수는 누적 정답 수와 정답률을 곱해 계산해요.", "Ranking score = total correct answers × your accuracy.");
e("rs_to_me", "result", "첫 버튼", "내 퀴즈 결과 보고 공유하기", "View and share my quiz results");
e("rs_more", "result", "두 번째 버튼", "문제 더 풀고 랭킹 올리기", "Play more to climb the ranks");

// ---------- 내 퀴즈 ----------
e("me_none", "me", "내 퀴즈 없을 때 제목", "아직 내 퀴즈가 없어요", "You don't have a quiz yet");
e("me_none_note", "me", "내 퀴즈 없을 때 설명", "다른 브라우저(인스타 앱 등)에서 만들었다면, 그때 저장한 ‘이어보기 링크’를 열어주세요.", "If you made your quiz in another browser (like inside the Instagram app), open the link you copied there.");
e("me_upload", "me", "내 퀴즈 없을 때 버튼", "내 결산 올리기", "Upload my recap");
e("me_new_title", "me", "막 만든 뒤 제목", "내 퀴즈가 만들어졌어요!", "Your quiz is ready!");
e("me_new_sub", "me", "막 만든 뒤 제목 아래", "친구들에게 보내서 내 올해 1위를 맞혀보게 하세요.", "Send it to friends and see if they can guess your top artist of the year.");
e("me_share_sub", "me", "SHARE. 칸 설명", "친구들이 내 올해 1위 아티스트를 맞혀볼 수 있게 퀴즈 링크를 보내요.", "Send your quiz link so friends can guess your top artist of the year.");
e("me_preview", "me", "SHARE. 칸 펼치기", "친구에게 보이는 내 퀴즈 미리보기", "Preview what friends will see");
e("me_unl_unverified", "me", "일반 게임에 안 나올 때 (아티스트 확인 못 함)", "직접 입력한 아티스트 중 애플 뮤직에서 찾지 못한 이름이 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요.", "Some artists you typed in couldn't be found on Apple Music, so your quiz won't appear in the main game. People with your link can still play it.");
e("me_unl_dup", "me", "일반 게임에 안 나올 때 (같은 결산)", "같은 결산이 이미 올라와 있어서 일반 게임에는 나오지 않아요. 링크로 들어온 사람은 풀 수 있어요.", "The same recap is already in the game, so yours won't appear in the main game. People with your link can still play it.");
e("me_unl_consent", "me", "일반 게임에 안 나올 때 (동의 안 함)", "일반 게임 출제에 동의하지 않아서, 링크로 들어온 사람만 풀 수 있어요.", "You chose to keep your quiz out of the main game, so only people with your link can play it.");
e("me_unl_admin", "me", "일반 게임에 안 나올 때 (운영자 확인 중)", "운영자가 확인하는 동안 일반 게임에서 잠시 뺐어요. 링크로 들어온 사람은 풀 수 있어요.", "We've paused your quiz in the main game while we check it. People with your link can still play it.");
e("me_resp_title", "me", "응답 결과 제목", "내 퀴즈 응답 결과", "My quiz responses");
e("me_resp_none", "me", "아직 응답 없을 때", "아직 아무도 풀지 않았어요. 퀴즈를 공유해 보세요!", "No one has played yet. Share your quiz!");
e("me_resp_total", "me", "응답 인원", "총 {n}명이 내 음악 취향을 맞히는 데 참여했어요.", "{n} people have tried to guess your top artist.");
e("me_real", "me", "정답 보기 옆", " (실제 1위)", " (the answer)");
e("me_count", "me", "보기별 비율", "{pct}% · {n}명", "{pct}% · {n}");
e("me_rate_good", "me", "많이 맞혔을 때", "{p}%가 내 1위를 맞혔어요. 취향이 잘 드러나는 편이네요!", "{p}% guessed your top artist. Your taste is easy to read!");
e("me_rate_bad", "me", "다른 보기를 더 많이 골랐을 때", "사람들은 내가 {name}을(를) 가장 많이 들었을 거라고 생각했어요. 실제 1위를 맞힌 사람은 {p}%뿐이에요!", "Most people thought you played {name} the most. Only {p}% got your real top artist!");
e("me_owner_q", "me", "이어보기 링크 줄", "퀴즈 결과 나중에 다시 보려면?", "Want to check your results later?");
e("me_owner_btn", "me", "이어보기 링크 버튼", "링크 복사하기", "Copy link");
e("me_owner_copied", "me", "이어보기 링크 복사 뒤", "복사했어요. 나만 보는 곳에 보관하세요. 이 링크를 연 사람은 내 기록을 지울 수도 있어요.", "Copied. Keep it somewhere private. Anyone who opens this link can delete your data.");
e("me_play_title", "me", "PLAY. 칸 제목", "다른 리스너의 1위도 맞혀볼래요?", "Want to guess other people's top artists too?");
e("me_play_sub", "me", "PLAY. 칸 설명", "5문제를 풀면 내 음악 취향 추리력 순위도 알려드려요.", "Answer 5 and we'll show you where your taste-guessing skills rank.");
e("me_play_btn", "me", "PLAY. 칸 버튼", "다른 사람 퀴즈 풀기", "Play other quizzes");
e("me_photo_is_text", "me", "PHOTO. 칸 제목 (글자로 낼 때)", "지금은 글자로 출제돼요", "Your quiz currently uses text clues");
e("me_photo_is_photo", "me", "PHOTO. 칸 제목 (사진으로 낼 때)", "지금은 사진으로 출제돼요", "Your quiz currently uses your photo");
e("me_photo_reported", "me", "신고로 글자형이 됐을 때", "사진에서 1위가 보인다는 신고가 있어서 글자 단서로 바꿔 뒀어요.", "Someone reported that your top artist is visible in the screenshot, so we switched to text clues.");
e("me_photo_admin", "me", "운영자가 글자형으로 바꿨을 때", "사진에서 1위가 보여서 운영자가 글자 단서로 바꿔 뒀어요.", "Your top artist was visible in the screenshot, so we switched your quiz to text clues.");
e("me_photo_hidden", "me", "PHOTO. 칸 설명 (글자로 낼 때)", "결산 사진은 숨겨 뒀어요. 다시 사진으로 바꿀 수 있어요.", "Your screenshot is hidden. You can switch back anytime.");
e("me_photo_hidden_admin", "me", "PHOTO. 칸 설명 (운영자가 글자로 바꿨을 때)", "결산 사진은 숨겨 뒀어요.", "Your screenshot is hidden.");
e("me_photo_hint", "me", "PHOTO. 칸 설명 (사진으로 낼 때)", "정답이 제대로 가려지지 않았다면, 사진 대신 글자로 문제를 낼 수 있어요.", "If your top artist isn't fully covered, you can use text clues instead.");
e("me_switching", "me", "PHOTO. 버튼 (바꾸는 중)", "바꾸는 중…", "Switching…");
e("me_to_photo", "me", "PHOTO. 버튼", "다시 사진으로 내기", "Switch back to photo");
e("me_to_text", "me", "PHOTO. 버튼", "사진 대신 글자로 내기", "Use text clues instead");
e("me_photo_after", "me", "PHOTO. 칸 맨 아래", "바뀐 퀴즈는 위의 미리보기에서 확인할 수 있어요. 스토리 이미지는 새로 만들면 반영돼요.", "Check the preview above to see the change. New Story images will match it.");
e("me_continue", "me", "맨 아래 버튼 (게임 시작한 경우)", "게임 계속하기", "Continue game");
e("me_delete", "me", "맨 아래 링크", "내 데이터 삭제하기", "Delete my data");
e("me_delete_confirm", "me", "삭제 확인 창", "내 결산, 내 퀴즈, 받은 응답, 게임 기록이 모두 삭제돼요. 되돌릴 수 없어요. 삭제할까요?", "This deletes your recap, your quiz, its responses and your game history. It can't be undone. Delete?");
e("me_masked_alt", "me", "확인 화면 가린 사진 미리보기 (읽어주기용)", "1위를 가린 내 결산 미리보기", "Preview of my recap with the top artist covered");

// ---------- 공유·스토리 ----------
e("sh_story", "share", "공유 아이콘 이름", "스토리", "Story");
e("sh_kakao", "share", "공유 아이콘 이름", "카카오톡", "KakaoTalk");
e("sh_threads", "share", "공유 아이콘 이름", "스레드", "Threads");
e("sh_link", "share", "공유 아이콘 이름", "링크 복사", "Copy link");
e("sh_making", "share", "스토리 누른 뒤·미리보기 자리", "스토리 이미지 만드는 중…", "Making your Story image…");
e("sh_story_fail", "share", "스토리 이미지 실패", "스토리 이미지를 만들지 못했어요. 다시 시도해 주세요.", "Couldn't create your Story image. Please try again.");
e("sh_copied", "share", "링크 복사 뒤", "퀴즈 링크를 복사했어요!", "Quiz link copied!");
e("sh_copy_fail", "share", "링크 복사 실패", "복사를 못 했어요. 주소창의 링크를 복사해 주세요.", "Couldn't copy. Please copy the link from the address bar.");
e("sh_story_label", "share", "아이콘 아래 미리보기 제목", "스토리 공유용 이미지", "Instagram Story image");
e("sh_story_alt", "share", "미리보기 이미지 설명 (읽어주기용)", "스토리용 이미지 미리보기", "Story image preview");
e("kk_button", "share", "카카오톡 공유 카드 버튼 (카카오 키 있을 때)", "퀴즈 풀러 가기", "Take the quiz");
e("kk_shared", "share", "카카오톡 누른 뒤 (공유창)", "공유창에서 카카오톡을 골라 친구에게 보내주세요.", "Pick KakaoTalk in the share menu to send it to a friend.");
e("kk_copied", "share", "카카오톡 누른 뒤 (복사)", "공유 문구와 퀴즈 링크를 복사했어요. 카카오톡 대화방에 붙여넣어 주세요.", "Message and quiz link copied. Paste them into a KakaoTalk chat.");
e("kk_failed", "share", "카카오톡 실패", "공유를 못 열었어요. 주소창의 링크를 복사해 보내주세요.", "Couldn't open sharing. Copy the link from the address bar and send it.");
e("st_downloaded", "share", "스토리 이미지 저장된 뒤 ({sticker} = 아래 둘 중 하나)", "이미지를 저장했어요. 인스타 스토리에 올린 뒤 {sticker}", "Image saved. Post it to your Instagram Story, then {sticker}");
e("st_shared", "share", "스토리 공유창 연 뒤", "인스타 스토리에서 {sticker}", "In your Instagram Story, {sticker}");
e("st_sticker_copied", "share", "스토리 안내 뒷부분 (링크 복사됨)", "'링크' 스티커를 누르고 붙여넣기 하세요. 퀴즈 링크는 복사해 뒀어요!", "tap the ‘Link’ sticker and paste. Your quiz link is already copied!");
e("st_sticker", "share", "스토리 안내 뒷부분 (복사 안 됨)", "'링크' 스티커로 퀴즈 링크를 붙여주세요.", "add your quiz link with the ‘Link’ sticker.");
e("img_who_nick", "share", "스토리 이미지: 누구의 (닉네임 있을 때)", "@{nick}의", "@{nick}'s");
e("img_who_anon", "share", "스토리 이미지: 누구의 (닉네임 없을 때)", "이 리스너의", "This listener's");
e("img_q", "share", "스토리 이미지 질문 (*초록 칸*)", "2026년 *1위* 아티스트는?", "*No.1* artist of 2026?");
e("img_artists", "share", "스토리 이미지 A 칸", "최애 아티스트", "Top artists");

e("st_share_fail", "share", "공유 실패", "공유하지 못했어요. 아래 이미지 저장과 링크 복사를 이용해 주세요.", "Couldn't share. Save the image and copy the quiz link below.");
e("st_manual_copy", "share", "수동 복사", "아래 주소를 길게 눌러 복사해 주세요.", "Press and hold the link below to copy it.");
e("st_copy_btn", "share", "링크 복사 버튼", "스토리 링크 복사하기", "Copy Story link");
e("st_copy_label", "share", "링크 입력란", "스토리 퀴즈 링크", "Story quiz link");
e("st_preview_error", "share", "미리보기 실패", "이미지를 불러오지 못했어요.", "Couldn't load the image.");
e("st_save_note", "share", "다운로드 안내", "다운로드가 시작되지 않으면 이미지 열기를 이용해 주세요.", "If the download doesn't start, open the image instead.");
e("st_save_btn", "share", "저장 버튼", "스토리 이미지 저장하기", "Save Story image");
e("st_open_btn", "share", "이미지 열기", "이미지 열기", "Open image");
e("st_retry_btn", "share", "미리보기 재시도", "미리보기 다시 불러오기", "Reload preview");
e("st_copy_missing", "share", "복사 실패 안내", "링크를 복사하지 못했어요. 아래 링크 복사 버튼을 이용해 주세요.", "Couldn't copy the link. Use the copy button below.");
e("st_share_done", "share", "공유 처리 후", "인스타 스토리에 링크 스티커를 붙여 주세요.", "Add a Link sticker to your Instagram Story.");
e("st_share_cancel", "share", "공유 취소", "아래 이미지 저장 버튼도 이용할 수 있어요.", "You can also save the image below.");
e("st_share_manual", "share", "공유 미지원", "아래 이미지를 저장해 스토리에 올려 주세요.", "Save the image below and post it to your Story.");
e("err_story_download", "error", "다운로드 오류", "스토리 이미지를 불러오지 못했어요. 이전 화면으로 돌아가 다시 시도해 주세요.", "Couldn't load the Story image. Go back and try again.");

// ---------- 오류 (서버가 보내는 한국어 문구 → 영어) ----------
e("err_generic", "error", "알 수 없는 오류", "문제가 생겼어요. 잠시 후 다시 시도해 주세요.", "Something went wrong. Please try again in a moment.");
e("err_bad_request", "error", "요청 오류", "요청이 올바르지 않아요.", "Something's wrong with that request.");
e("err_quiz_404", "error", "퀴즈 없음", "퀴즈를 찾을 수 없어요.", "We couldn't find this quiz.");
e("err_question_404", "error", "문제 없음", "문제를 찾을 수 없어요.", "We couldn't find this question.");
e("err_own_quiz", "error", "내 퀴즈를 풀려고 할 때", "내 퀴즈는 풀 수 없어요.", "You can't play your own quiz.");
e("err_bad_option", "error", "보기 오류", "보기가 올바르지 않아요.", "That answer choice isn't valid.");
e("err_load_q", "error", "문제 불러오기 실패", "문제를 불러오지 못했어요.", "Couldn't load the question.");
e("err_save_answer", "error", "답 저장 실패", "답을 저장하지 못했어요.", "Couldn't save your answer.");
e("err_upload_first", "error", "결산 없이 게임하려 할 때", "먼저 내 결산을 올려주세요.", "Please upload your recap first.");
e("err_restore", "error", "이어보기 링크 오류", "링크가 올바르지 않거나 삭제된 기록이에요.", "This link is invalid, or the data was deleted.");
e("err_restore_fail", "error", "이어보기 실패", "기록을 찾지 못했어요.", "We couldn't find your data.");
e("err_consent", "error", "필수 동의 없음", "필수 동의가 필요해요.", "Please agree to the required item.");
e("err_exists", "error", "퀴즈가 이미 있을 때", "이미 내 퀴즈를 만들었어요. 다시 만들려면 내 퀴즈 화면에서 삭제해 주세요.", "You already made a quiz. To make a new one, delete it from My Quiz first.");
e("err_platform", "error", "플랫폼 없음", "플랫폼을 선택해 주세요.", "Please choose a platform.");
e("err_need3", "error", "아티스트 3명 미만", "1~3위 아티스트는 꼭 필요해요.", "Your top 3 artists are required.");
e("err_dup_artist", "error", "같은 아티스트 두 번", "같은 아티스트가 두 번 들어가 있어요.", "The same artist is listed twice.");
e("err_options", "error", "보기 만들기 실패", "오답 보기를 3개 만들지 못했어요.", "Couldn't make enough answer choices.");
e("err_save", "error", "저장 실패", "저장하지 못했어요. 다시 시도해 주세요.", "Couldn't save. Please try again.");
e("err_report_reason", "error", "신고 이유 없음", "신고 이유를 골라 주세요.", "Please pick a reason.");
e("err_report_own", "error", "내 퀴즈 신고", "내 퀴즈는 내 퀴즈 화면에서 글자형으로 바꿀 수 있어요.", "You can switch your own quiz to text clues on My Quiz.");
e("err_report_fail", "error", "신고 실패", "신고를 보내지 못했어요.", "Couldn't send the report.");
e("rp_need_detail", "error", "기타 신고 내용 없음", "어떤 점이 이상한지 적어 주세요.", "Please tell us what's wrong.");
e("err_no_ai", "error", "자동 인식 꺼짐", "지금은 자동 인식을 쓸 수 없어요. 직접 입력해 주세요.", "Auto-reading isn't available right now. Please type it in.");
e("err_no_image", "error", "이미지 없음", "이미지를 올려주세요.", "Please upload an image.");
e("err_image_type", "error", "이미지 형식", "JPG 또는 PNG 이미지만 올릴 수 있어요.", "Only JPG or PNG images are supported.");
e("err_image_size", "error", "이미지 크기", "이미지가 너무 커요. (최대 8MB)", "That image is too big. (Max 8MB)");
e("err_read_fail", "error", "인식 실패", "인식에 실패했어요. 다시 시도해 주세요.", "Couldn't read the image. Please try again.");
e("err_busy", "error", "AI 사용량 많음", "지금 참여자가 많아요. 잠시 후 다시 시도해 주세요.", "Lots of people are playing right now. Please try again in a moment.");
e("err_ai_conn", "error", "AI 연결 실패", "이미지 인식 서버에 연결하지 못했어요. 다시 시도해 주세요.", "Couldn't connect to the image reader. Please try again.");
e("err_ai_refused", "error", "AI가 못 읽음", "이 이미지는 읽을 수 없었어요. 직접 입력해 주세요.", "We couldn't read this image. Please type it in.");
e("err_ai_empty", "error", "AI 결과 없음", "인식 결과가 비어 있어요. 다시 시도해 주세요.", "Nothing was read from the image. Please try again.");
e("err_not_recap", "error", "결산 화면이 아닐 때", "연말 결산 화면을 찾지 못했어요. 안내된 화면을 캡처해서 올려주세요.", "This doesn't look like a year-end recap. Please upload the screen shown in the guide.");
e("err_melon_card", "error", "멜론 다른 화면", "멜론은 ‘나의 최애 아티스트 TOP5’ 카드를 올려주세요.", "For Melon, please upload the ‘나의 최애 아티스트 TOP5’ card.");
e("err_yt_screen", "error", "유튜브 뮤직 다른 화면", "유튜브 뮤직은 ‘가장 즐겨 들은 아티스트’ 화면을 올려주세요.", "For YouTube Music, please upload your top artists screen.");
e("err_need3_screen", "error", "1~3위가 안 보일 때", "1~3위 아티스트가 보이는 화면이 필요해요.", "We need a screen that shows your top 3 artists.");

export const MESSAGES = E;

// t("ko", "wrong", { answer: "IU" }) → "아쉬워요! 정답은 IU"
export function t(lang, key, vars) {
  const m = E[key];
  if (!m) return key;
  let s = m[lang] ?? m.ko;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
  return s;
}

// 서버가 보낸 한국어 오류 문구를 영어로 (목록에 없으면 영어 일반 오류 문구)
const BY_KO = new Map(Object.values(E).map((m) => [m.ko, m.en]));
export function translateError(lang, msg) {
  if (lang !== "en" || !msg) return msg;
  return BY_KO.get(msg) ?? (/[가-힣]/.test(msg) ? E.err_generic.en : msg);
}
