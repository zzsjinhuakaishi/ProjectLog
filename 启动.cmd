@echo off
chcp 65001 >nul
setlocal
pushd "%~dp0" || exit /b 1
node -e "const [major,minor] = process.versions.node.split('.').map(Number); process.exit(major>22 || major===22 && minor>=13 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo 请安装 Node.js 22.13 或更高版本，重开此窗口。下载地址 https://nodejs.org/
  goto :failed
)
if not exist "ProjectLog.mjs" (
  if not exist "build.mjs" (
    echo 请将 ProjectLog.mjs 与本启动文件放在同一目录。
    goto :failed
  )
  if not exist "node_modules\esbuild\package.json" (
    call npm ci --no-audit --no-fund
    if errorlevel 1 goto :failed
  )
  node build.mjs
  if errorlevel 1 goto :failed
)
node "ProjectLog.mjs" --open
if errorlevel 1 goto :failed
popd
exit /b 0

:failed
pause
popd
exit /b 1
