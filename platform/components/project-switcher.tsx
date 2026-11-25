"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setCurrentProject } from "@/app/(app)/project-actions";

type Project = { id: number; name: string; code: string };

export function ProjectSwitcher({ projects, current }: { projects: Project[]; current: { id: number; name: string } }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="nav-switch" ref={box}>
      <button
        className={`switch-btn${pending ? " is-busy" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <i className="switch-dot" />
        <span className="switch-name ellipsis">{current.name}</span>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {open ? (
        <div className="menu is-open" role="menu">
          {projects.map((p) => (
            <button
              key={p.id}
              role="menuitem"
              className={`menu-item${p.id === current.id ? " is-on" : ""}`}
              onClick={() => {
                setOpen(false);
                start(async () => {
                  await setCurrentProject(p.id);
                  router.refresh();
                });
              }}
            >
              <span className="switch-dot" />{p.name}
              {p.id === current.id ? <span className="dim" style={{ marginLeft: "auto", fontSize: 11 }}>当前</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
