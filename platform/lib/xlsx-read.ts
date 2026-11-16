/**
 * 极简 XLSX 读取器（无第三方依赖）
 * - 解析 ZIP 中央目录，支持 store / deflate
 * - 读第一个 worksheet，兼容共享字符串、内联字符串与数字
 * 仅覆盖常见导出/编辑场景；复杂公式与合并单元格不解析。
 */
import { inflateRawSync } from "node:zlib";

function readZip(buf: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("不是有效的 xlsx（缺少 ZIP 结束标记）");

  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);

  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.subarray(off + 46, off + 46 + nameLen).toString("utf-8");

    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compSize);

    files.set(name, method === 0 ? Buffer.from(raw) : inflateRawSync(raw));
    off += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, "&");
}

function textOf(xml: string) {
  return decodeXml([...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));
}

function colIndex(ref: string) {
  const letters = ref.replace(/[^A-Z]/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export function readXlsx(buf: Buffer): (string | number)[][] {
  const files = readZip(buf);

  const shared: string[] = [];
  const sst = files.get("xl/sharedStrings.xml");
  if (sst) {
    for (const m of sst.toString("utf-8").matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(textOf(m[1]));
  }

  // 第一个 sheet 的路径：workbook.xml → rels → sheet1.xml
  let sheetPath = "xl/worksheets/sheet1.xml";
  const wb = files.get("xl/workbook.xml")?.toString("utf-8") ?? "";
  const relId = wb.match(/<sheet[^>]*r:id="([^"]+)"/)?.[1];
  const rels = files.get("xl/_rels/workbook.xml.rels")?.toString("utf-8") ?? "";
  if (relId) {
    const target = rels.match(new RegExp(`Id="${relId}"[^>]*Target="([^"]+)"`))?.[1]
      ?? rels.match(new RegExp(`Target="([^"]+)"[^>]*Id="${relId}"`))?.[1];
    if (target) sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  }

  const sheetXml = files.get(sheetPath)?.toString("utf-8");
  if (!sheetXml) throw new Error("未找到工作表数据");

  const rows: (string | number)[][] = [];
  for (const rowMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: (string | number)[] = [];
    for (const c of rowMatch[1].matchAll(/<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1] ?? "";
      const inner = c[2] ?? "";
      const ref = attrs.match(/r="([A-Z]+)\d+"/)?.[1];
      const type = attrs.match(/t="([^"]+)"/)?.[1];
      const idx = ref ? colIndex(ref) : cells.length;

      let value: string | number = "";
      if (type === "s") {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        value = v !== undefined ? (shared[Number(v)] ?? "") : "";
      } else if (type === "inlineStr" || type === "str") {
        value = textOf(inner);
      } else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        if (v !== undefined && v !== "") {
          const num = Number(v);
          value = Number.isFinite(num) ? num : decodeXml(v);
        }
      }
      while (cells.length < idx) cells.push("");
      cells[idx] = value;
    }
    rows.push(cells);
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
}

/** Excel 日期序列号 → YYYY-MM-DD（1900 基准，含 1900 闰年 bug 偏移） */
export function excelSerialToDate(v: number): string | null {
  if (!Number.isFinite(v) || v < 1 || v > 60000) return null;
  const ms = Math.round((v - 25569) * 86400 * 1000);
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}
