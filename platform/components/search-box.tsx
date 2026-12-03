"use client";

import { useRouter } from "next/navigation";

/** 顶栏搜索：点击/回车打开命令面板（与 ⌘K 同一入口） */
export function SearchBox() {
  const router = useRouter();

  const open = () => {
    window.dispatchEvent(new CustomEvent("zhuxu:open-command"));
  };

  return (
    <input
      className="input"
      placeholder="搜索或跳转…（⌘K）"
      style={{ width: 210 }}
      readOnly
      onClick={open}
      onFocus={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      }}
      aria-label="搜索或跳转，按 Command K 打开命令面板"
      title="搜索工作包、成员、文档或跳转页面（⌘K）"
    />
  );
}
