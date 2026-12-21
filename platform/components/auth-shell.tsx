import type { ReactNode } from "react";
import { IconSprite } from "@/components/icons";
import { NoelTree } from "@/components/noel-tree";

/** 认证页共用外壳：左侧品牌、右侧表单。表单区域保留 .auth2-head / .auth2-form-body 等既有类。 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="auth3">
      <IconSprite />
      <div className="auth3-sheet">
        <aside className="auth3-brand">
          <div className="auth3-lockup">
            <span className="brand-mark auth3-mark">筑</span>
            <span className="brand-text">
              <strong>筑序</strong>
              <span>ZHUXU · PM</span>
            </span>
          </div>

          <div className="auth3-pitch">
            <span className="auth3-kicker">PROJECT MANAGEMENT</span>
            <h2>把项目，<br />理清楚。</h2>
            <p>进度、时间线、工作包、交付与周报，放在同一张桌上。</p>
          </div>

          <ul className="auth3-feats">
            <li>项目简报</li>
            <li>工作包与看板</li>
            <li>时间线与交付</li>
            <li>周报与提醒</li>
          </ul>

          <div className="auth3-brand-foot">筑序 · ZHUXU · PM</div>
        </aside>

        <section className="auth3-panel">
          <header className="auth2-head">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </header>
          {children}
          {footer ? <footer className="auth2-foot">{footer}</footer> : null}
        </section>
      </div>
      <NoelTree className="auth3-tree" idPrefix="auth" />
    </main>
  );
}
