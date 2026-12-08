import Link from "next/link";
import type { CalendarDay } from "@/lib/data/dashboard";

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

export function MonthCalendar({ calendar }: { calendar: { label: string; prev: string; next: string; days: CalendarDay[] } }) {
  return (
    <div className="cal-wrap">
      <div className="cal-head">
        <Link className="cal-nav" href={`/dashboard?m=${calendar.prev}`} aria-label="上个月">‹</Link>
        <div className="cal-title">{calendar.label}</div>
        <Link className="cal-nav" href={`/dashboard?m=${calendar.next}`} aria-label="下个月">›</Link>
      </div>
      <div className="cal-grid cal-week">
        {WEEKDAYS.map((d) => <span key={d} className="cal-weekday">{d}</span>)}
      </div>
      <div className="cal-grid cal-days">
        {calendar.days.map((d) => {
          const dots = [
            d.due > 0 ? "due" : null,
            d.meeting > 0 ? "meet" : null,
            d.deliverable > 0 ? "del" : null,
          ].filter(Boolean) as string[];
          const tip = [
            d.due ? `${d.due} 个工作包截止` : "",
            d.meeting ? `${d.meeting} 场会议` : "",
            d.deliverable ? `${d.deliverable} 个交付物` : "",
          ].filter(Boolean).join(" · ");
          return (
            <div
              key={d.date}
              className={`cal-day${d.inMonth ? "" : " is-out"}${d.isToday ? " is-today" : ""}`}
              title={tip || undefined}
            >
              <span className="cal-num">{d.day}</span>
              <span className="cal-dots">
                {dots.map((k) => <i key={k} className={`cal-dot is-${k}`} />)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="cal-legend">
        <span><i className="cal-dot is-due" />工作包截止</span>
        <span><i className="cal-dot is-meet" />会议</span>
        <span><i className="cal-dot is-del" />交付物</span>
      </div>
    </div>
  );
}
