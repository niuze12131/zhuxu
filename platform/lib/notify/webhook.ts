/**
 * IM Webhook 的成功判定。
 *
 * 关键坑：钉钉/企业微信在「关键词不匹配、token 失效、被限流」时仍返回 HTTP 200，
 * 真正的错误码在响应体里（`errcode !== 0`）。只判断 `res.ok` 会把失败记成「已发送」。
 * Slack 则是 HTTP 错误 + `body.ok === false`。三种都要处理。
 */
export async function assertWebhookOk(res: Response): Promise<void> {
  const text = await res.text().catch(() => "");
  if (!res.ok) throw new Error(`webhook HTTP ${res.status} ${text.slice(0, 120)}`);

  let body: { errcode?: number; errmsg?: string; ok?: boolean; error?: string } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    return; // 非 JSON 响应（部分网关只回空体）视为成功
  }
  if (!body) return;
  if (typeof body.errcode === "number" && body.errcode !== 0) {
    throw new Error(`webhook errcode ${body.errcode}：${body.errmsg ?? "未知错误"}`);
  }
  if (body.ok === false) throw new Error(`webhook 拒绝：${body.error ?? "未知错误"}`);
}
