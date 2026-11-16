"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";

type Props = { user: { name: string; isAdmin: boolean } };

const GROUPS: { title: string; items: { href: string; label: string; icon: string }[] }[] = [
  {
    title: "全部项目",
    items: [
      { href: "/dashboard", label: "工作台", icon: "i-board" },
      { href: "/portfolio", label: "项目总览", icon: "i-layers" },
      { href: "/reminders", label: "到期提醒", icon: "i-bell" },
      { href: "/warranty", label: "维保管理", icon: "i-wrench" },
      { href: "/workload", label: "团队负载", icon: "i-users" },
    ],
  },
  {
    title: "当前项目",
    items: [
      { href: "/overview", label: "概览", icon: "i-home" },
      { href: "/work-packages", label: "工作包", icon: "i-task" },
      { href: "/gantt", label: "时间线", icon: "i-timeline" },
      { href: "/board", label: "看板", icon: "i-board" },
      { href: "/risks", label: "风险登记", icon: "i-alert" },
      { href: "/vulns", label: "漏洞登记", icon: "i-vuln" },
      { href: "/reqbug", label: "需求登记", icon: "i-bug" },
      { href: "/deliverables", label: "交付物验收", icon: "i-check" },
      { href: "/weekly", label: "周报", icon: "i-doc" },
      { href: "/members", label: "成员与权限", icon: "i-shield" },
    ],
  },
  {
    title: "协作",
    items: [
      { href: "/docs", label: "文档", icon: "i-doc" },
      { href: "/forum", label: "讨论区", icon: "i-chat" },
      { href: "/meetings", label: "会议", icon: "i-calendar" },
    ],
  },
];

export function Sidebar({ user }: Props) {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">筑</span>
        <span className="brand-text">
          <strong>筑序</strong>
          <span>ZHUXU · PM</span>
        </span>
      </div>
      <div className="project-switch">
        <button className="switch-btn">
          <i className="switch-dot" />
          <span className="switch-name">滨江智慧园区平台</span>
          <span aria-hidden>⌄</span>
        </button>
      </div>
      <nav className="nav">
        {GROUPS.map((g) => (
          <div className="nav-group" key={g.title}>
            <div className="nav-label">{g.title}</div>
            {g.items.map((it) => {
              const active = pathname === it.href || pathname.startsWith(it.href + "/");
              return (
                <Link key={it.href} href={it.href} className={`nav-item${active ? " is-active" : ""}`}>
                  <Icon name={it.icon} />
                  <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <span className="avatar avatar-sm a-1">{user.name.slice(0, 1)}</span>
        <span className="who">
          <b>{user.name}</b>
          <span>项目经理 · 我的账户</span>
        </span>
      </div>
    </aside>
  );
}
