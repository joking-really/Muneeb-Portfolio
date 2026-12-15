@echo off
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "PORT=4524"
set "URL=http://localhost:%PORT%"

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%URL%/' -UseBasicParsing -TimeoutSec 1; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel%==0 (
  start "" "%URL%"
  exit /b 0
)

where node >nul 2>nul
if %errorlevel%==0 (
  start "The Systems Atlas Server" /min node -e "eval(Buffer.from('Y29uc3QgaHR0cCA9IHJlcXVpcmUoJ2h0dHAnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdmcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgncGF0aCcpOwpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsxXSk7CmNvbnN0IGJhc2UgPSByb290ICsgcGF0aC5zZXA7CmNvbnN0IHR5cGVzID0gewogICcuaHRtbCc6ICd0ZXh0L2h0bWw7IGNoYXJzZXQ9dXRmLTgnLAogICcuY3NzJzogJ3RleHQvY3NzOyBjaGFyc2V0PXV0Zi04JywKICAnLmpzJzogJ3RleHQvamF2YXNjcmlwdDsgY2hhcnNldD11dGYtOCcsCiAgJy5qc29uJzogJ2FwcGxpY2F0aW9uL2pzb24nLAogICcud2VicCc6ICdpbWFnZS93ZWJwJywKICAnLnBuZyc6ICdpbWFnZS9wbmcnLAogICcuanBnJzogJ2ltYWdlL2pwZWcnLAogICcuc3ZnJzogJ2ltYWdlL3N2Zyt4bWwnLAogICcud29mZjInOiAnZm9udC93b2ZmMicKfTsKaHR0cC5jcmVhdGVTZXJ2ZXIoKHJlcSwgcmVzKSA9PiB7CiAgbGV0IHU7CiAgdHJ5IHsgdSA9IGRlY29kZVVSSUNvbXBvbmVudChyZXEudXJsLnNwbGl0KCc/JylbMF0pOyB9CiAgY2F0Y2ggeyByZXMud3JpdGVIZWFkKDQwMCkuZW5kKCdCYWQgcmVxdWVzdCcpOyByZXR1cm47IH0KICBsZXQgZiA9IHBhdGguam9pbihyb290LCB1ID09PSAnLycgPyAnaW5kZXguaHRtbCcgOiB1KTsKICBpZiAoZiAhPT0gcm9vdCAmJiAhZi5zdGFydHNXaXRoKGJhc2UpKSB7IHJlcy53cml0ZUhlYWQoNDAzKS5lbmQoJ0ZvcmJpZGRlbicpOyByZXR1cm47IH0KICBpZiAoZnMuZXhpc3RzU3luYyhmKSAmJiBmcy5zdGF0U3luYyhmKS5pc0RpcmVjdG9yeSgpKSBmID0gcGF0aC5qb2luKGYsICdpbmRleC5odG1sJyk7CiAgaWYgKCFmcy5leGlzdHNTeW5jKGYpKSB7IHJlcy53cml0ZUhlYWQoNDA0KS5lbmQoJ05vdCBmb3VuZCcpOyByZXR1cm47IH0KICBjb25zdCBleHQgPSBwYXRoLmV4dG5hbWUoZikudG9Mb3dlckNhc2UoKTsKICByZXMud3JpdGVIZWFkKDIwMCwgeyAnQ29udGVudC1UeXBlJzogdHlwZXNbZXh0XSB8fCAnYXBwbGljYXRpb24vb2N0ZXQtc3RyZWFtJywgJ0NhY2hlLUNvbnRyb2wnOiAnbm8tc3RvcmUnIH0pOwogIGZzLmNyZWF0ZVJlYWRTdHJlYW0oZikucGlwZShyZXMpOwp9KS5saXN0ZW4oTnVtYmVyKHByb2Nlc3MuYXJndlsyXSksICcxMjcuMC4wLjEnKTs=','base64').toString('utf8'))" "%ROOT%" %PORT%
  powershell -NoProfile -Command "for($i=0;$i -lt 30;$i++){try{$r=Invoke-WebRequest -Uri '%URL%/' -UseBasicParsing -TimeoutSec 1;if($r.StatusCode -eq 200){exit 0}}catch{}Start-Sleep -Milliseconds 150}"
  start "" "%URL%"
  exit /b 0
)

where python >nul 2>nul
if %errorlevel%==0 (
  start "The Systems Atlas Server" /min python -m http.server %PORT% --bind 127.0.0.1 --directory "%ROOT%"
  powershell -NoProfile -Command "for($i=0;$i -lt 30;$i++){try{$r=Invoke-WebRequest -Uri '%URL%/' -UseBasicParsing -TimeoutSec 1;if($r.StatusCode -eq 200){exit 0}}catch{}Start-Sleep -Milliseconds 150}"
  start "" "%URL%"
  exit /b 0
)

echo Node.js or Python 3 is required to launch the local portfolio server.
pause
exit /b 1
