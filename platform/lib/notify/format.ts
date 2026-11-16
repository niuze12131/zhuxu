/** 出站消息统一前缀：钉钉自定义机器人若启用「自定义关键词」，必须把关键词设为「筑序」 */
export const NOTIFY_KEYWORD = "筑序";
export const NOTIFY_PREFIX = `【${NOTIFY_KEYWORD}】`;

export function formatOutbound(subject: string, body?: string) {
  const head = subject.startsWith(NOTIFY_PREFIX) ? subject : `${NOTIFY_PREFIX}${subject}`;
  return body ? `${head}\n${body}` : head;
}
