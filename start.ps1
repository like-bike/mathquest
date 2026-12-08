Write-Host "Starting MathQuest Backend (port 8001) & Frontend (port 5174)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location e:\antigravirti\mathquest\backend; .\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8001 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location e:\antigravirti\mathquest\frontend; npm run dev"
Write-Host "MathQuest is launching at http://localhost:5174" -ForegroundColor Green
