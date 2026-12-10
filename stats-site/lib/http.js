export const json = (data, status = 200) => Response.json(data, { status });

export function route(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      console.error(e);
      return json({ error: "숫자를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." }, 500);
    }
  };
}
