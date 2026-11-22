Write-Host "========================================================" -ForegroundColor Green
Write-Host "  LATTICE: Civic Road Response Platform (No Login)" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Green
Write-Host ""

Set-Location $PSScriptRoot

if (-not (Test-Path "node_modules")) {
    Write-Host "Installing project packages..." -ForegroundColor Yellow
    npm install
}

Write-Host "Opening LATTICE in browser at http://localhost:5173..." -ForegroundColor Green
Start-Process "http://localhost:5173"

Write-Host "Starting Vite development server..." -ForegroundColor Cyan
npm run dev
