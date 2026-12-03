/**
 * 图标 sprite：从原型 shell.html 抽取，保持视觉一致。
 * 用法：<Icon name="i-task" /> → <svg><use href="#i-task" /></svg>
 */
export function IconSprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden focusable="false">
<defs>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-award" viewBox="0 0 24 24"><circle cx="12" cy="9.2" r="5.4"/><path d="M8.6 13.9 7 21l5-2.6 5 2.6-1.6-7.1"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-report" viewBox="0 0 24 24"><path d="M13.6 3.4H7.2c-1 0-1.8.8-1.8 1.8v13.6c0 1 .8 1.8 1.8 1.8h9.6c1 0 1.8-.8 1.8-1.8V8.4z"/><path d="M13.6 3.4v5h5"/><path d="M8.6 12.6h6.8M8.6 15.8h6.8M8.6 9.4h2.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-briefcase" viewBox="0 0 24 24"><rect x="3.4" y="7.2" width="17.2" height="12.2" rx="2"/><path d="M9 7.2V5.6c0-1 .8-1.8 1.8-1.8h2.4c1 0 1.8.8 1.8 1.8v1.6"/><path d="M3.4 12.4h17.2"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-wrench" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-home" viewBox="0 0 24 24"><path d="M3.5 10.6 12 3.6l8.5 7M5.5 9.4V20h13V9.4"/><path d="M10 20v-5.2h4V20"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-grid" viewBox="0 0 24 24"><rect x="3.8" y="3.8" width="7" height="7" rx="1.6"/><rect x="13.2" y="3.8" width="7" height="7" rx="1.6"/><rect x="3.8" y="13.2" width="7" height="7" rx="1.6"/><rect x="13.2" y="13.2" width="7" height="7" rx="1.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-layers" viewBox="0 0 24 24"><path d="m12 3.5 8.5 4.2L12 11.9 3.5 7.7z"/><path d="m3.5 12 8.5 4.2 8.5-4.2"/><path d="m3.5 16.4 8.5 4.1 8.5-4.1"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-timeline" viewBox="0 0 24 24"><path d="M3 6h8M3 12h5M3 18h11"/><rect x="12.5" y="4.2" width="7" height="3.6" rx="1"/><rect x="14" y="16.2" width="6.5" height="3.6" rx="1"/><path d="M9 10.2v5.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-board" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="5" height="15" rx="1.4"/><rect x="9.8" y="4.5" width="5" height="9.5" rx="1.4"/><rect x="16.1" y="4.5" width="5" height="12.5" rx="1.4"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-users" viewBox="0 0 24 24"><circle cx="9.2" cy="8.4" r="3.1"/><path d="M3.6 19.2c.5-3 2.7-4.6 5.6-4.6s5.1 1.6 5.6 4.6"/><path d="M16.2 8.6a2.8 2.8 0 0 1 0 5.4"/><path d="M17.6 19.2c-.2-2-.8-3.4-1.9-4.3"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-alert" viewBox="0 0 24 24"><path d="M12 4.2 21 19.6H3z"/><path d="M12 9.8v4.1"/><circle cx="12" cy="16.8" r=".5" fill="currentColor" stroke="none"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.6v4.9l3.2 1.9"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-folder" viewBox="0 0 24 24"><path d="M3.6 7.4c0-1 .8-1.8 1.8-1.8h3.9l2 2.2h7.3c1 0 1.8.8 1.8 1.8v8.6c0 1-.8 1.8-1.8 1.8H5.4c-1 0-1.8-.8-1.8-1.8z"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-mic" viewBox="0 0 24 24"><rect x="9.2" y="3.2" width="5.6" height="10" rx="2.8"/><path d="M5.8 11.2a6.2 6.2 0 0 0 12.4 0M12 17.4v3.2M9.4 20.6h5.2"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-bug" viewBox="0 0 24 24"><rect x="8" y="8" width="8" height="9" rx="4"/><path d="M12 8V5.5M9.5 5.5 12 8l2.5-2.5M8 11H4.5M16 11h3.5M8 14.5H5M16 14.5h3M8.5 18l-2 2M15.5 18l2 2"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-vuln" viewBox="0 0 24 24"><path d="M8.2 8.6a4.4 4.4 0 0 1 7.6 3.1v2.1a3.8 3.8 0 0 1-7.6 0z"/><path d="M12 8.2V5.6M12 5.6 10.6 4M12 5.6 13.4 4"/><path d="M8.2 11H5.4M18.6 11h-2.8M8.4 15.4l-2.3 1.4M15.6 15.4l2.3 1.4M9 6.4 7.4 5.2M15 6.4l1.6-1.2"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-clipboard" viewBox="0 0 24 24"><rect x="5.5" y="4.5" width="13" height="16" rx="2"/><path d="M9.5 4.5V3.4h5v1.1"/><path d="M9 9.5h6M9 13h6M9 16.5h3.5"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-shield" viewBox="0 0 24 24"><path d="M12 3.4 19.4 6v5.8c0 4.2-2.9 7.6-7.4 9-4.5-1.4-7.4-4.8-7.4-9V6z"/><path d="m9.2 11.9 2 2 3.6-3.9"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-org" viewBox="0 0 24 24"><path d="M4 20V7.5L12 4l8 3.5V20"/><path d="M4 20h16"/><path d="M9 20v-5.5h6V20"/><path d="M9 10.5h.01M15 10.5h.01M12 10.5h.01"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-settings" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-search" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m15.6 15.6 4.2 4.2"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-plus" viewBox="0 0 24 24"><path d="M12 5.2v13.6M5.2 12h13.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-chevron-down" viewBox="0 0 24 24"><path d="m6.5 9.5 5.5 5.5 5.5-5.5"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-chevron-right" viewBox="0 0 24 24"><path d="m9.5 6.5 5.5 5.5-5.5 5.5"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-chevron-left" viewBox="0 0 24 24"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-filter" viewBox="0 0 24 24"><path d="M3.6 5.4h16.8l-6.6 7.6v6.1l-3.6 1.8v-7.9z"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-more" viewBox="0 0 24 24"><circle cx="12" cy="5.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="18.6" r="1.1" fill="currentColor" stroke="none"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-check" viewBox="0 0 24 24"><path d="m5 12.6 4.4 4.4L19 6.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-bell" viewBox="0 0 24 24"><path d="M6.4 9.8a5.6 5.6 0 0 1 11.2 0c0 4 1.4 5.4 1.4 5.4H5s1.4-1.4 1.4-5.4"/><path d="M10.2 18.6a2 2 0 0 0 3.6 0"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-file" viewBox="0 0 24 24"><path d="M13.6 3.4H7.2c-1 0-1.8.8-1.8 1.8v13.6c0 1 .8 1.8 1.8 1.8h9.6c1 0 1.8-.8 1.8-1.8V8.4z"/><path d="M13.6 3.4v5h5"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-upload" viewBox="0 0 24 24"><path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-download" viewBox="0 0 24 24"><path d="M12 4v11M7.6 10.8 12 15.2l4.4-4.4M5 19.6h14"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-trend-up" viewBox="0 0 24 24"><path d="M4 16.4 9.8 10l3.4 3.4L20 6.6"/><path d="M15.4 6.6H20v4.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-trend-down" viewBox="0 0 24 24"><path d="M4 7.6 9.8 14l3.4-3.4L20 17.4"/><path d="M15.4 17.4H20v-4.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-close" viewBox="0 0 24 24"><path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-link" viewBox="0 0 24 24"><path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l2.6-2.6a3.6 3.6 0 0 0-5.1-5.1l-1.3 1.3"/><path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-2.6 2.6a3.6 3.6 0 0 0 5.1 5.1l1.3-1.3"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-calendar" viewBox="0 0 24 24"><rect x="4" y="5.4" width="16" height="14.6" rx="2"/><path d="M4 9.8h16M8.4 3.4v3.6M15.6 3.4v3.6"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-message" viewBox="0 0 24 24"><path d="M20 12.4c0 3.6-3.6 6.5-8 6.5-1 0-2-.2-2.9-.5L4.4 20l1-3.3A6.2 6.2 0 0 1 4 12.4c0-3.6 3.6-6.5 8-6.5s8 2.9 8 6.5"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-task" viewBox="0 0 24 24"><rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.2"/><path d="m7.8 12 2.4 2.4 5-5.2"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-milestone" viewBox="0 0 24 24"><path d="M12 3.4 20.6 12 12 20.6 3.4 12z"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-phase" viewBox="0 0 24 24"><path d="M4 6.6h16M4 12h10M4 17.4h13"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-logout" viewBox="0 0 24 24"><path d="M14 4.6H6.6c-1 0-1.8.8-1.8 1.8v11.2c0 1 .8 1.8 1.8 1.8H14"/><path d="M17.4 12H9.8M14.6 8.6 18 12l-3.4 3.4"/></symbol>
    <symbol fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" id="i-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4"/><path d="M9.8 9.6a2.3 2.3 0 1 1 3.2 2.6c-.7.4-1 .9-1 1.7v.4"/><circle cx="12" cy="17" r=".5" fill="currentColor" stroke="none"/></symbol>
  </defs>
    </svg>
  );
}

export function Icon({ name, size = 15, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} className={className} aria-hidden focusable="false">
      <use href={`#${name}`} />
    </svg>
  );
}
