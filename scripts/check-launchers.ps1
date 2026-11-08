$ErrorActionPreference = 'Stop'
$env:PROJECT_LAUNCHER_NO_BROWSER = '1'
$env:PROJECT_LAUNCHER_NONINTERACTIVE = '1'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
function Assert-True($ok, [string]$message) { if (-not $ok) { throw $message } }
function Read-State { return [IO.File]::ReadAllText((Join-Path $projectRoot '.local-server\state.json')) | ConvertFrom-Json }
& cmd.exe /d /c (Join-Path $projectRoot 'start-server.bat')
Assert-True ($LASTEXITCODE -eq 0) 'Initial start failed'
$before = Read-State
$ownedId = [int]$before.processes[0].processId
$sentinel = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList '-e','"setInterval(()=>{},1000)"' -WindowStyle Hidden -PassThru
try {
  & cmd.exe /d /c (Join-Path $projectRoot 'start-server.bat')
  Assert-True ($LASTEXITCODE -eq 0) 'Repeat start failed'
  $after = Read-State
  Assert-True ([int]$after.processes[0].processId -eq $ownedId) 'Repeat start spawned another service'
  Assert-True ((Get-Process -Id $ownedId).MainWindowHandle -eq [IntPtr]::Zero) 'Service has a visible main window'
  $response = Invoke-WebRequest -Uri 'http://127.0.0.1:4190/' -UseBasicParsing -TimeoutSec 5
  Assert-True ($response.StatusCode -eq 200 -and $response.Content.Contains('Fredgineer')) 'Front end health check failed'
  & cmd.exe /d /c (Join-Path $projectRoot 'stop-server.bat')
  Assert-True ($LASTEXITCODE -eq 0) 'Stop failed'
  Start-Sleep -Milliseconds 300
  Assert-True ($null -eq (Get-Process -Id $ownedId -ErrorAction SilentlyContinue)) 'Owned service still running'
  Assert-True ($null -ne (Get-Process -Id $sentinel.Id -ErrorAction SilentlyContinue)) 'Unrelated Node process was stopped'
  & cmd.exe /d /c (Join-Path $projectRoot 'stop-server.bat')
  Assert-True ($LASTEXITCODE -eq 0) 'Repeated stop failed'
  & cmd.exe /d /c (Join-Path $projectRoot 'start-server.bat')
  Assert-True ($LASTEXITCODE -eq 0) 'Cold restart failed'
  Write-Output 'PASS: cold start, hidden service, HTTP front end, same-PID reuse, stop, repeated stop, restart, unrelated process preserved.'
} finally {
  $sentinel.Refresh()
  if (-not $sentinel.HasExited) { $sentinel.Kill() }
  [Environment]::SetEnvironmentVariable('PROJECT_LAUNCHER_NO_BROWSER', $null, 'Process')
  [Environment]::SetEnvironmentVariable('PROJECT_LAUNCHER_NONINTERACTIVE', $null, 'Process')
}
