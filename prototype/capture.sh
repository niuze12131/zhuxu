#!/usr/bin/env bash
# 批量截取原型页面（1440 宽）。用法：
#   cd prototype && python3 -m http.server 4321   # 先起静态服务
#   ./capture.sh                                  # 输出到 screenshots/
set -euo pipefail
cd "$(dirname "$0")"

BASE="${BASE:-http://127.0.0.1:4321/index.html}"
OUT="screenshots"
mkdir -p "$OUT"

CHROME="${CHROME:-google-chrome}"
snap() { # $1=hash  $2=输出文件名  $3=高度(默认 900)
  local h="${3:-900}"
  timeout 60s "$CHROME" --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage --hide-scrollbars \
    --force-device-scale-factor=1 --window-size=1440,"$h" --virtual-time-budget=3000 \
    --force-prefers-reduced-motion \
    --screenshot="$OUT/$2" "$BASE#$1" >/dev/null 2>&1 || echo "  ! 截图失败：$2"
  echo "  ✓ $2"
}

echo "截取页面…"
snap "dashboard"                 "01-dashboard.png"          1080
snap "portfolio"                 "02b-portfolio.png"         1150
snap "reminders"                 "02c-reminders.png"         1500
snap "overview"                  "02-overview.png"           1180
snap "weekly"                    "02d-weekly.png"            1520
snap "deliverables"              "03b-deliverables.png"      1520
snap "deliverables/deliverable/D-10"  "18-drawer-acceptance.png"  1000
snap "work-packages"             "03-work-packages.png"      1450
snap "gantt"                     "04-gantt.png"              930
snap "board"                     "05-board.png"              930
snap "workload"                  "06-workload.png"           1000
snap "risks"                     "07-risks.png"              1010
snap "vulns"                     "07b-vulns.png"             1150
snap "reqbug"                    "07c-reqbug.png"            1150
snap "reqbug/reqbug/BUG-03"       "19b-drawer-bug.png"        1000
snap "vulns/vuln/VUL-01"         "19-drawer-vuln.png"        1000
snap "warranty"                  "08b-warranty.png"          1200
snap "docs"                      "09-docs.png"               900
snap "forum"                     "09b-forum.png"             1150
snap "meetings"                  "10-meetings.png"           930
snap "members"                   "11-members.png"            900
snap "members/tab/roles"         "11b-members-roles.png"     920
snap "admin"                     "12e-admin.png"             1000
snap "admin/tab/directory"       "12f-admin-directory.png"   1000
snap "admin/tab/audit"           "12g-admin-audit.png"       980
snap "work-packages/wp/WP-0112"  "13-drawer-wp.png"          1000
snap "risks/risk/R-01"           "14-drawer-risk.png"        1000
snap "portfolio/project/PRJ-2026-011"  "16-drawer-project.png"  1000
snap "warranty/warranty/PRJ-2025-032"  "17-drawer-warranty.png" 1000

echo "完成 → $OUT/"
