"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { ProjectSwitcher } from "@/components/project-switcher";
import { NoelTree } from "@/components/noel-tree";

type Props = {
  user: { name: string; isAdmin: boolean; id: number; avatarKey: string | null };
  projects: { id: number; name: string; code: string }[];
  currentProject: { id: number; name: string };
};

const GROUPS: { title: string; items: { href: string; label: string; icon: string }[] }[] = [
  {
    title: "全部项目",
    items: [
      { href: "/dashboard", label: "工作台", icon: "i-grid" },
      { href: "/portfolio", label: "项目总览", icon: "i-briefcase" },
      { href: "/reminders", label: "到期提醒", icon: "i-bell" },
      { href: "/warranty", label: "维保管理", icon: "i-wrench" },
      { href: "/workload", label: "团队负载", icon: "i-users" },
      { href: "/weekly/all", label: "周报汇总", icon: "i-report" },
    ],
  },
  {
    title: "协作",
    items: [
      { href: "/docs", label: "文档", icon: "i-folder" },
      { href: "/forum", label: "讨论区", icon: "i-message" },
      { href: "/meetings", label: "会议", icon: "i-mic" },
    ],
  },
  {
    title: "当前项目",
    items: [
      { href: "/overview", label: "概览", icon: "i-home" },
      { href: "/work-packages", label: "工作包", icon: "i-layers" },
      { href: "/gantt", label: "时间线", icon: "i-timeline" },
      { href: "/board", label: "看板", icon: "i-board" },
      { href: "/risks", label: "风险登记", icon: "i-alert" },
      { href: "/vulns", label: "漏洞登记", icon: "i-vuln" },
      { href: "/reqbug", label: "需求登记", icon: "i-clipboard" },
      { href: "/deliverables", label: "交付物验收", icon: "i-award" },
      { href: "/weekly", label: "周报", icon: "i-report" },
      { href: "/members", label: "成员与权限", icon: "i-shield" },
    ],
  },
];


export function Sidebar({ user, projects, currentProject }: Props) {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">筑</span>
        <span className="brand-text">
          <strong>筑序</strong>
          <span>ZHUXU · PM</span>
        </span>
        <NoelTree className="brand-tree" idPrefix="brand" />
      </div>
      <nav className="nav">
        {GROUPS.map((g) => (
          <div className="nav-group" key={g.title}>
            <div className="nav-label">{g.title}</div>
            {g.title === "当前项目" ? <ProjectSwitcher projects={projects} current={currentProject} /> : null}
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
      <NoelTree className="sidebar-tree" idPrefix="sidebar" />
      <Link className="sidebar-foot" href="/account" title="我的账户：改密码、外观、通知偏好">
        {user.avatarKey ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="avatar avatar-sm a-1" src={`/api/avatars/${user.id}?v=${encodeURIComponent(user.avatarKey)}`} alt={user.name} style={{ objectFit: "cover" }} />
        ) : (
          <span className="avatar avatar-sm a-1">{user.name.slice(0, 1)}</span>
        )}
        <span className="who">
          <b>{user.name}</b>
          <span>我的账户</span>
        </span>
      </Link>
    </aside>
  );
}
