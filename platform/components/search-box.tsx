"use client";

/** 顶栏搜索：点击/回车打开命令面板（与 ⌘K 同一入口）；移动端显示为按钮 */
export function SearchBox() {
  const open = () => {
    window.dispatchEvent(new CustomEvent("zhuxu:open-command"));
  };

  return (
    <>
      <input
        className="input topbar-search"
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
      <button className="btn btn-quiet btn-sm topbar-search-btn" type="button" onClick={open} aria-label="搜索" title="搜索">
        <svg width="15" height="15" aria-hidden="true"><use href="#i-search" /></svg>
      </button>
    </>
  );
}
