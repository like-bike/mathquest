param(
    [Parameter(Mandatory=$true)]
    [string]$SpaceRepo,  # 例如: yourname/mathquest
    [string]$TursoUrl = "",
    [string]$TursoToken = ""
)

$ErrorActionPreference = "Stop"
Write-Host "=== 1. 检查 Hugging Face 登录状态 ===" -ForegroundColor Cyan
hf auth whoami
if ($LASTEXITCODE -ne 0) {
    Write-Host "请先运行: hf auth login （输入你的 Hugging Face Write Token）" -ForegroundColor Yellow
    exit 1
}

Write-Host "=== 2. 创建或确认 Docker Space: $SpaceRepo ===" -ForegroundColor Cyan
hf repo create $SpaceRepo --repo-type space --space-sdk docker --exist-ok

Write-Host "=== 3. 上传项目代码到 Hugging Face Spaces ===" -ForegroundColor Cyan
hf upload $SpaceRepo "e:\antigravirti\mathquest" . --repo-type space `
    --exclude ".git/**" `
    --exclude "backend/.venv/**" `
    --exclude "backend/__pycache__/**" `
    --exclude "backend/*.db" `
    --exclude "backend/uploads/**" `
    --exclude "frontend/node_modules/**" `
    --exclude "frontend/dist/**"

if ($TursoUrl -and $TursoToken) {
    Write-Host "=== 4. 写入 Turso 云端永久数据库密钥 ===" -ForegroundColor Cyan
    python -c "from huggingface_hub import HfApi; api=HfApi(); api.add_space_secret('$SpaceRepo', 'TURSO_DATABASE_URL', '$TursoUrl'); api.add_space_secret('$SpaceRepo', 'TURSO_AUTH_TOKEN', '$TursoToken'); print('Secrets saved!')"
}

Write-Host ""
Write-Host "部署已触发！约 2~3 分钟构建完成后即可通过手机和电脑 24 小时访问：" -ForegroundColor Green
$slug = $SpaceRepo.Replace("/", "-").ToLower()
Write-Host "https://$slug.hf.space" -ForegroundColor Cyan
