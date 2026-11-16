"use client";

export function PrintButton({ label = "打印 / 存 PDF" }: { label?: string }) {
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>{label}</button>
  );
}
