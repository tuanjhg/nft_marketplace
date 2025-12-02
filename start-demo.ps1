# OpenSea Clone - Demo Startup Script
# Run this script to start all services for the demo

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  OpenSea Clone - Local Demo Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

# Check for Anvil
if (-not (Get-Command "anvil" -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Anvil not found. Please install Foundry:" -ForegroundColor Red
    Write-Host "  curl -L https://foundry.paradigm.xyz | bash" -ForegroundColor Yellow
    Write-Host "  foundryup" -ForegroundColor Yellow
    exit 1
}

Write-Host "[1/5] Starting Anvil local testnet..." -ForegroundColor Green
Start-Process -FilePath "anvil" -WindowStyle Normal

Start-Sleep -Seconds 3

Write-Host "[2/5] Compiling contracts..." -ForegroundColor Green
Set-Location $projectRoot
npx hardhat compile

Write-Host "[3/5] Deploying contracts..." -ForegroundColor Green
npx hardhat run scripts/deploy.ts --network localhost

Write-Host "[4/5] Starting backend API..." -ForegroundColor Green
$backendPath = Join-Path $projectRoot "backend"
Start-Process -FilePath "cmd" -ArgumentList "/c cd /d `"$backendPath`" && npx ts-node src/index.ts" -WindowStyle Normal

Start-Sleep -Seconds 2

Write-Host "[5/5] Starting frontend..." -ForegroundColor Green
$frontendPath = Join-Path $projectRoot "frontend"
Start-Process -FilePath "cmd" -ArgumentList "/c cd /d `"$frontendPath`" && npm run dev" -WindowStyle Normal

Start-Sleep -Seconds 3

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  All services started!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Services running:" -ForegroundColor White
Write-Host "  - Anvil:    http://127.0.0.1:8545" -ForegroundColor Gray
Write-Host "  - Backend:  http://localhost:3001" -ForegroundColor Gray
Write-Host "  - Frontend: http://localhost:3000" -ForegroundColor Gray
Write-Host ""
Write-Host "Test Accounts (Anvil):" -ForegroundColor White
Write-Host "  Account 0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266" -ForegroundColor Gray
Write-Host "  Private:   0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  Account 1: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8" -ForegroundColor Gray
Write-Host "  Private:   0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" -ForegroundColor DarkGray
Write-Host ""
Write-Host "Press any key to open the frontend in your browser..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

Start-Process "http://localhost:3000"
