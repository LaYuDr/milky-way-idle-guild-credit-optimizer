#!/bin/zsh
cd -- "${0:A:h}" || exit 1
manager="../银河奶牛本地开发服务/启动并检查.command"
if [[ -f "$manager" ]]; then
  exec /bin/zsh "$manager"
fi
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
print '未找到统一后台管理工具，使用前台调试模式；请保持此终端运行。'
exec node tools/dev-server.js
