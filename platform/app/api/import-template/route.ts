import { getSessionUser } from "@/lib/auth";
import { buildXlsx } from "@/lib/xlsx";

export const dynamic = "force-dynamic";

const HEADERS = ["主题", "类型", "负责人", "开始日期", "结束日期", "预估工时", "状态", "优先级", "备注"];
const SAMPLE = ["示例：平台部署与数据迁移", "任务", "陈默", "2026-11-02", "2026-11-20", "180", "未开始", "高", "可删除此行"];

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response("未登录", { status: 401 });

  const format = new URL(req.url).searchParams.get("format");
  if (format === "xlsx") {
    const buf = buildXlsx("工作包导入", [HEADERS, SAMPLE]);
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="work-package-template.xlsx"',
      },
    });
  }

  const csv = "\uFEFF" + HEADERS.join(",") + "\r\n" + SAMPLE.join(",") + "\r\n";
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="work-package-template.csv"',
    },
  });
}
