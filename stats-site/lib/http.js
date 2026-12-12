export const json = (data, status = 200) => Response.json(data, { status });

// 운영자에게 그대로 보여줄 한국어 메시지
export class UserFacingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function route(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof UserFacingError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "숫자를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." }, 500);
    }
  };
}
