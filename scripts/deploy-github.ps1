param(
  [Parameter(Mandatory = $true)]
  [string]$RepoUrl
)

$ErrorActionPreference = "Stop"

Write-Host "==> 1/3 校验类型、单测与生产构建..." -ForegroundColor Cyan
npm run typecheck
npm run test
npm run build

Write-Host "==> 2/3 绑定 GitHub 远程仓库..." -ForegroundColor Cyan
$existing = git remote 2>$null
if ($existing -contains "origin") {
  git remote set-url origin $RepoUrl
} else {
  git remote add origin $RepoUrl
}

$branch = (git rev-parse --abbrev-ref HEAD).Trim()
Write-Host "==> 3/3 推送分支 $branch 到 GitHub..." -ForegroundColor Cyan
git push -u origin $branch

if ($RepoUrl -match "github\.com[:/]([^/]+)/([^/.]+)") {
  $owner = $Matches[1]
  $repo = $Matches[2]
  Write-Host ""
  Write-Host "推送成功！请到 https://github.com/$owner/$repo/settings/pages" -ForegroundColor Green
  Write-Host "将 Build and deployment -> Source 选为 'GitHub Actions'，等 ~1 分钟即可在线游玩：" -ForegroundColor Green
  Write-Host "https://$owner.github.io/$repo/" -ForegroundColor Yellow
}
