#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="$PWD/runtime:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "请先安装 Node.js 20 或更高版本 https://nodejs.org/"
  exit 1
fi
URL="http://127.0.0.1:7788"
label=local.suishouchuan.room
dir="$HOME/Library/Application Support/Suishouchuan"
log="$HOME/Library/Logs/Suishouchuan.log"
ready(){ curl --noproxy '*' --max-time 1 -fs "$URL/api/room" | grep -q '"id":"host"'; }
if ! ready; then
  umask 077
  mkdir -p "$dir" "$HOME/Library/Logs"
  plist="$dir/$label.plist"
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
  plutil -create xml1 "$plist"
  plutil -insert Label -string "$label" "$plist"
  plutil -insert ProgramArguments -array "$plist"
  plutil -insert ProgramArguments.0 -string "$(command -v node)" "$plist"
  plutil -insert ProgramArguments.1 -string "$PWD/server.mjs" "$plist"
  plutil -insert RunAtLoad -bool YES "$plist"
  plutil -insert StandardOutPath -string "$log" "$plist"
  plutil -insert StandardErrorPath -string "$log" "$plist"
  launchctl bootstrap "gui/$(id -u)" "$plist"
  for i in {1..80}; do
    if ready; then break; fi
    sleep 0.25
  done
fi
if ! ready; then
  echo "启动失败，请检查端口 7788 及日志 $log"
  exit 1
fi
echo "随手传已在后台运行 $URL"
echo "可关闭终端。在网页的房间设置中关闭服务。"
if [[ "${ROOM_NO_OPEN:-}" != 1 ]]; then
  open -a "Google Chrome" "$URL" || open "$URL"
fi
