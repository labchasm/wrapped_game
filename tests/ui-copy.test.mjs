import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("운영자가 확정한 화면 문구 유지", () => {
  const changes = [
  [
    "app/upload/page.js",
    [
      [
        "쓰는 앱에 따라 이런 이미지를 올리면 돼요!",
        "이용하는 음악 앱의 결산 이미지를 올려주세요!"
      ],
      [
        "이미지 올림 · 바꾸려면 누르기",
        "다른 이미지로 변경하기"
      ],
      [
        "\"01에서 이미지를 먼저 올려주세요\"",
        "\"이미지를 먼저 올려주세요.\""
      ],
      [
        "\"읽는 중…\"",
        "\"결산 정보 읽는 중…\""
      ],
      [
        "1위를 가릴 자리를 잡고 있어요",
        "1위 아티스트를 가리고 있어요."
      ],
      [
        "원본은 저장하지 않아요(1위를 가린 사진만 문제로 써요). 글자 인식에는 외부 AI(OpenAI)를 사용해요.",
        "원본 이미지는 저장하지 않으며, 1위를 가린 이미지만 퀴즈에 사용해요. 결산 정보 인식에는 OpenAI를 이용해요."
      ]
    ]
  ],
  [
    "app/confirm/page.js",
    [
      [
        "다른 리스너의 퀴즈 5문제를 풀면 내 퀴즈를 공유할 수 있어요!",
        "\"내 퀴즈 만들기\""
      ]
    ]
  ],
  [
    "app/result/page.js",
    [
      [
        "내 퀴즈 확인 · 공유하기",
        "내 퀴즈 결과 보고 공유하기"
      ]
    ]
  ],
  [
    "app/me/page.js",
    [
      [
        "지금은 글자 단서로 나가요",
        "지금은 글자로 출제돼요"
      ],
      [
        "지금은 결산 사진으로 나가요",
        "지금은 사진으로 출제돼요"
      ],
      [
        "바뀐 모습은 아래 ‘다른 사람에게 보이는 내 퀴즈 미리보기’에서 볼 수 있어요. 스토리 이미지는 새로 만들어야 바뀌어요.",
        "바뀐 퀴즈는 위의 미리보기에서 확인할 수 있어요. 스토리 이미지는 새로 만들면 반영돼요."
      ]
    ]
  ]
];
  for (const [path, edits] of changes) {
    // 화면 문구는 lib/i18n.js 로 모였으므로 화면 파일 + 문구 목록을 함께 봄
    const source = readFileSync(new URL("../" + path, import.meta.url), "utf8") + readFileSync(new URL("../lib/i18n.js", import.meta.url), "utf8");
    for (const [before, after] of edits) {
      assert.ok(source.includes(after), path + ": " + after);
      assert.ok(!source.includes(before), path + ": old copy remains");
    }
  }
});
