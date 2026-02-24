@echo off
echo ==========================================
echo Ligando o motor do sistema (API Python)...
echo ==========================================

:: Garante que o script vai rodar na pasta certa
cd /d "%~dp0"

:: Inicia o Uvicorn (FastAPI) em uma janela minimizada para não atrapalhar
start /min cmd /c "uvicorn api:app --host 0.0.0.0 --port 8000"

:: Espera 2 segundos para dar tempo da API ligar completamente
timeout /t 2 /nobreak >nul

:: Abre o seu arquivo index.html no navegador padrão do computador
echo Abrindo a interface...
start frontend\index.html

:: Fecha essa janelinha preta do atalho
exit