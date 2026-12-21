@echo off
rem Avvia Mintboard con il Node installato accanto (cartella node) e apre lo studio nel browser.
set "PATH=%~dp0node;%PATH%"
call "%~dp0dashboard\avvia.cmd"
