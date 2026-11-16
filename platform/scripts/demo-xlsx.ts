/** 生成一份可直接导入的示例 xlsx：npx tsx scripts/demo-xlsx.ts [out.xlsx] */
import { writeFileSync } from "node:fs";
import { buildXlsx } from "../lib/xlsx";
import { readXlsx } from "../lib/xlsx-read";

const out = process.argv[2] ?? "data/示例-工作包导入.xlsx";
const buf = buildXlsx("工作包导入", [
  ["主题", "类型", "负责人", "开始日期", "结束日期", "预估工时", "状态", "优先级", "备注"],
  ["视频平台对接联调", "任务", "陈默", "2026-11-18", "2026-11-30", "120", "未开始", "高", ""],
  ["平台上线演练", "里程碑", "周维", "2026-12-05", "2026-12-05", "", "未开始", "高", ""],
  ["运维手册编写", "任务", "何静", "2026-11-25", "2026-12-10", "40", "未开始", "中", ""],
]);
writeFileSync(out, buf);
console.log(`written ${out} · ${readXlsx(buf).length - 1} 行数据 · ${buf.length} bytes`);
