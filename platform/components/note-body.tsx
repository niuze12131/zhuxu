import type { ReactNode } from "react";

const IMG = /!\[([^\]]*)\]\((\/api\/attachments\/\d+(?:\?inline=1)?)\)/g;

/** 备注正文渲染：普通文字 + Markdown 图片（内嵌附件） */
export function NoteBody({ text, className }: { text: string; className?: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  IMG.lastIndex = 0;
  while ((m = IMG.exec(text)) !== null) {
    if (m.index > last) parts.push(<span key={`t${last}`}>{text.slice(last, m.index)}</span>);
    const [, alt, url] = m;
    parts.push(
      <a key={`i${m.index}`} href={url} target="_blank" rel="noreferrer" className="note-img-link">
        <img className="note-img" src={url} alt={alt || "备注图片"} loading="lazy" />
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<span key="tail">{text.slice(last)}</span>);

  return <div className={`note-body${className ? ` ${className}` : ""}`}>{parts}</div>;
}
