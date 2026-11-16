/**
 * 用 GitHub REST API 推送当前仓库（适用于 git 协议被拦截的环境）
 *   GITHUB_TOKEN=xxx GITHUB_REPO=owner/name node scripts/push-github.mjs [--create]
 */
import { execSync } from "node:child_process";

const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPO;
const branch = process.env.GITHUB_BRANCH ?? "main";
if (!token || !repo) {
  console.error("需要 GITHUB_TOKEN 与 GITHUB_REPO(owner/name)");
  process.exit(1);
}

const api = (p, init = {}) =>
  fetch(`https://api.github.com${p}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
      "user-agent": "zhuxu-push-script",
      ...(init.headers ?? {}),
    },
  });

const [owner, name] = repo.split("/");

let res = await api(`/repos/${owner}/${name}`);
let remoteExists = res.ok;
if (res.status === 404) {
  if (!process.argv.includes("--create")) {
    console.error(`仓库 ${repo} 不存在；加 --create 自动创建（需要 repo 权限）`);
    process.exit(1);
  }
  const me = await (await api("/user")).json();
  const create = await api(owner === me.login ? "/user/repos" : `/orgs/${owner}/repos`, {
    method: "POST",
    body: JSON.stringify({ name, private: true, auto_init: false }),
  });
  if (!create.ok) {
    console.error("创建仓库失败:", create.status, (await create.text()).slice(0, 200));
    process.exit(1);
  }
  console.log(`已创建仓库 ${repo}`);
  remoteExists = true;
}

// 空仓库不能直接建 blob（409）：先用 Contents API 落一个占位提交
const headRef = await api(`/repos/${owner}/${name}/git/ref/heads/${branch}`);
if (headRef.status === 404 || headRef.status === 409) {
  const init = await api(`/repos/${owner}/${name}/contents/README.md`, {
    method: "PUT",
    body: JSON.stringify({
      message: "chore: 初始化仓库",
      content: Buffer.from("# 筑序项目管理平台\n\n初始化占位，稍后由脚本覆盖。\n", "utf-8").toString("base64"),
      branch,
    }),
  });
  if (!init.ok) {
    console.error("初始化空仓库失败:", init.status, (await init.text()).slice(0, 200));
    process.exit(1);
  }
  console.log("已初始化空仓库（占位提交）");
}

// 注意：必须用 -z + 关闭 quotepath，否则中文路径会被转义成 "docs/\344\270..."
const files = execSync("git -c core.quotepath=false ls-tree -r -z --full-tree HEAD", { encoding: "buffer" })
  .toString("utf-8")
  .split("\0")
  .filter(Boolean)
  .map((line) => {
    const tab = line.indexOf("\t");
    const meta = line.slice(0, tab);
    const path = line.slice(tab + 1);
    const [mode, type, sha] = meta.split(" ");
    return { mode, type, sha, path };
  })
  .filter((f) => f.type === "blob")
  // PUSH_EXCLUDE 可按前缀排除（例如令牌没有 Workflows 权限时排除 .github/workflows/）
  .filter((f) => {
    const ex = (process.env.PUSH_EXCLUDE ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    return !ex.some((prefix) => f.path.startsWith(prefix));
  });

// 拉取远端现有 tree，相同的 blob 直接复用，做到增量推送
const remoteTreeRes = await api(`/repos/${owner}/${name}/git/trees/${branch}?recursive=1`);
const remoteSha = new Map();
if (remoteTreeRes.ok) {
  const rt = await remoteTreeRes.json();
  for (const t of rt.tree ?? []) if (t.type === "blob") remoteSha.set(t.path, t.sha);
}

const changed = files.filter((f) => remoteSha.get(f.path) !== f.sha);
console.log(`共 ${files.length} 个文件，需上传 ${changed.length} 个…`);
const entries = [];
const changedSet = new Map(changed.map((f) => [f.path, f]));
for (const f of files) {
  if (!changedSet.has(f.path)) {
    entries.push({ path: f.path, mode: f.mode === "100755" ? "100755" : "100644", type: "blob", sha: f.sha });
    continue;
  }
  const buf = execSync(`git cat-file blob ${f.sha}`, { maxBuffer: 512 * 1024 * 1024 });
  const r = await api(`/repos/${owner}/${name}/git/blobs`, {
    method: "POST",
    body: JSON.stringify({ content: buf.toString("base64"), encoding: "base64" }),
  });
  if (!r.ok) {
    console.error(`blob 失败 ${f.path}:`, r.status, (await r.text()).slice(0, 160));
    process.exit(1);
  }
  entries.push({ path: f.path, mode: f.mode === "100755" ? "100755" : "100644", type: "blob", sha: (await r.json()).sha });
  if (entries.length % 25 === 0) console.log(`  已处理 ${entries.length}/${files.length}`);
}

const treeRes = await api(`/repos/${owner}/${name}/git/trees`, { method: "POST", body: JSON.stringify({ tree: entries }) });
if (!treeRes.ok) {
  console.error("tree 失败:", treeRes.status, (await treeRes.text()).slice(0, 300));
  process.exit(1);
}
const tree = await treeRes.json();

const headMsg = execSync("git log -1 --pretty=%B", { encoding: "utf-8" }).trim();
const headAuthor = execSync("git log -1 --pretty=%an", { encoding: "utf-8" }).trim();
const headEmail = execSync("git log -1 --pretty=%ae", { encoding: "utf-8" }).trim();

const refRes = await api(`/repos/${owner}/${name}/git/ref/heads/${branch}`);
// PUSH_PARENT 可指定父提交（用于丢弃中间的错误提交）
const forcedParent = process.env.PUSH_PARENT?.trim();
const parents = forcedParent ? [forcedParent] : refRes.ok ? [(await refRes.json()).object.sha] : [];

const commitRes = await api(`/repos/${owner}/${name}/git/commits`, {
  method: "POST",
  body: JSON.stringify({
    message: headMsg,
    tree: tree.sha,
    parents,
    author: { name: headAuthor, email: headEmail },
  }),
});
if (!commitRes.ok) {
  console.error("commit 失败:", commitRes.status, (await commitRes.text()).slice(0, 300));
  process.exit(1);
}
const commit = await commitRes.json();

const update = refRes.ok
  ? await api(`/repos/${owner}/${name}/git/refs/heads/${branch}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: Boolean(forcedParent) }) })
  : await api(`/repos/${owner}/${name}/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }) });

if (!update.ok) {
  console.error("更新分支失败:", update.status, (await update.text()).slice(0, 300));
  process.exit(1);
}
console.log(`完成：${repo} ${branch} → ${commit.sha.slice(0, 10)}（${files.length} 个文件，remoteExists=${remoteExists}）`);
