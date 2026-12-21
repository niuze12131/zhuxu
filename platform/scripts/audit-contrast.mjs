/**
 * 全皮肤灰阶对比度守卫（直接解析 CSS，不复制色值）
 * 用法：node scripts/audit-contrast.mjs [--fail]
 *
 * 口径：
 *   text-3 = 数据层次要信息（表格日期/负责人/元数据）→ 必须 ≥ 4.5:1（AA 正文）
 *   text-4 = 提示/装饰层，不承载数据             → 必须 ≥ 3.0:1，且禁止被 .dim 使用
 * --paper 常为半透明（如 neon 的 rgba(255,255,255,.045)），先合成到 --canvas 再算。
 * 加 --fail 时任一不达标以非零码退出，可用于 CI。
 */
import { readFileSync } from "node:fs";

const T3 = Number(process.env.T3 ?? 4.5);
const T4 = Number(process.env.T4 ?? 3.0);

const app = readFileSync("styles/app.css", "utf8");
const skins = readFileSync("styles/skins.css", "utf8");

const pick = (block, name) => {
  const m = block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8}|rgba?\\([^)]*\\))`));
  return m ? m[1] : null;
};

/** 取某个选择器的块（到下一个同名层级 } 为止；这些块都是扁平的 token 声明） */
const blockOf = (css, selector) => {
  const i = css.indexOf(selector);
  if (i < 0) return null;
  const start = css.indexOf("{", i);
  let depth = 0;
  for (let j = start; j < css.length; j++) {
    if (css[j] === "{") depth++;
    else if (css[j] === "}") {
      depth--;
      if (depth === 0) return css.slice(start + 1, j);
    }
  }
  return null;
};

const parse = (c) => {
  const s = c.trim();
  if (s.startsWith("rgb")) {
    const [r, g, b, a = 1] = s.slice(s.indexOf("(") + 1, -1).split(",").map((x) => parseFloat(x));
    return { r, g, b, a };
  }
  const h = s.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16), a: 1 };
};
const composite = (fg, bg) => ({
  r: fg.r * fg.a + bg.r * (1 - fg.a),
  g: fg.g * fg.a + bg.g * (1 - fg.a),
  b: fg.b * fg.a + bg.b * (1 - fg.a),
});
const lin = (c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : Math.pow((c / 255 + 0.055) / 1.055, 2.4));
const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

// ---- 组装每个可见主题的最终 token ----
const root = blockOf(app, ":root");
const base = {
  canvas: pick(root, "canvas"),
  paper: pick(root, "paper"),
  t3: pick(root, "text-3"),
  t4: pick(root, "text-4"),
};

const targets = [{ name: "default", ...base }];
for (const skin of ["neon", "candy", "pop", "hud", "noel"]) {
  const b = blockOf(skins, `html[data-skin="${skin}"] {`) ?? blockOf(skins, `html[data-skin="${skin}"]`);
  targets.push({
    name: skin,
    canvas: pick(b, "canvas") ?? base.canvas,
    paper: pick(b, "paper") ?? base.paper,
    t3: pick(b, "text-3") ?? base.t3,
    t4: pick(b, "text-4") ?? base.t4,
  });
}
const pixel = blockOf(skins, 'html[data-skin="pixel"] {') ?? blockOf(skins, 'html[data-skin="pixel"]');
const pxBase = {
  canvas: pick(pixel, "canvas") ?? base.canvas,
  paper: pick(pixel, "paper") ?? base.paper,
  t3: pick(pixel, "text-3") ?? base.t3,
  t4: pick(pixel, "text-4") ?? base.t4,
};
for (const theme of ["matrix", "famicom", "paper", "snes"]) {
  const sel = `html[data-skin="pixel"][data-pxtheme="${theme}"]`;
  const b = blockOf(skins, sel);
  targets.push({
    name: `pixel·${theme}`,
    canvas: (b && pick(b, "canvas")) ?? pxBase.canvas,
    paper: (b && pick(b, "paper")) ?? pxBase.paper,
    t3: (b && pick(b, "text-3")) ?? pxBase.t3,
    t4: (b && pick(b, "text-4")) ?? pxBase.t4,
  });
}

// ---- 检查 ----
let fails = 0;
console.log(`阈值：text-3 ≥ ${T3}，text-4 ≥ ${T4}\n`);
console.log("主题".padEnd(16), "text-3 色值   paper/canvas".padEnd(34), "text-4 色值   paper/canvas");
console.log("-".repeat(92));
for (const t of targets) {
  if (!t.t3 || !t.canvas) {
    console.log(`${t.name.padEnd(16)} !! token 缺失，无法判定`);
    fails++;
    continue;
  }
  const canvas = parse(t.canvas);
  const rawPaper = parse(t.paper ?? t.canvas);
  const paper = rawPaper.a < 1 ? composite(rawPaper, canvas) : rawPaper;
  const a3 = ratio(parse(t.t3), paper), b3 = ratio(parse(t.t3), canvas);
  const a4 = ratio(parse(t.t4), paper), b4 = ratio(parse(t.t4), canvas);
  const ok3 = Math.min(a3, b3) >= T3, ok4 = Math.min(a4, b4) >= T4;
  if (!ok3 || !ok4) fails++;
  console.log(
    t.name.padEnd(16),
    `${t.t3} ${a3.toFixed(2)}/${b3.toFixed(2)} ${ok3 ? "✓" : "✗"}`.padEnd(34),
    `${t.t4} ${a4.toFixed(2)}/${b4.toFixed(2)} ${ok4 ? "✓" : "✗"}`
  );
}

// ---- .dim 必须落在 text-3（数据层），不能被任何皮肤改回 text-4 ----
const badDim = [...`${app}\n${skins}`.matchAll(/\.dim\s*\{\s*color:\s*var\(--(text-4)\)/g)];
if (badDim.length) {
  console.log(`\n✗ 有 ${badDim.length} 处 .dim 指回 text-4（数据层不可用提示色）`);
  fails++;
}

console.log(fails ? `\n✗ ${fails} 项不达标` : "\n✓ 全部达标");
if (process.argv.includes("--fail") && fails) process.exit(1);
