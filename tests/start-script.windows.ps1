# Prueba local con Docker sustituido por una función; nunca ejecuta Docker real.
$ErrorActionPreference = 'Stop'
$startupScript = Join-Path (Split-Path -Parent $PSScriptRoot) 'scripts/start.ps1'
$global:gameCenterStartupTestCalls = [System.Collections.Generic.List[string]]::new()
$global:gameCenterStartupTestFailure = ''
function docker {
  $commandText = $args -join ' '
  $global:gameCenterStartupTestCalls.Add($commandText)
  $global:LASTEXITCODE = if ($global:gameCenterStartupTestFailure -and $commandText.Contains($global:gameCenterStartupTestFailure)) { 7 } else { 0 }
}
function Check-Startup([string]$Failure, [int]$ExpectedCalls, [bool]$Prepare = $false) {
  $global:gameCenterStartupTestCalls.Clear()
  $global:gameCenterStartupTestFailure = $Failure
  $previousUrl = $env:GAMECENTER_DETECTED_URL
  $caught = $false
  $caughtMessage = ''
  try { & $startupScript -PrepareOnly:$Prepare } catch { $caught = $true; $caughtMessage = $_.Exception.Message }
  if ($caught -ne [bool]$Failure) { throw "Resultado inesperado al simular '$Failure': $caughtMessage" }
  if ($global:gameCenterStartupTestCalls.Count -ne $ExpectedCalls) { throw "Secuencia inesperada: $($global:gameCenterStartupTestCalls -join '; ')" }
  if ($env:GAMECENTER_DETECTED_URL -ne $previousUrl) { throw 'No se ha restaurado el entorno del proceso.' }
}
Check-Startup '' 2
$expected = @('build center', 'up -d --no-build --force-recreate center')
for ($index = 0; $index -lt $expected.Count; $index++) {
  if (-not $global:gameCenterStartupTestCalls[$index].EndsWith($expected[$index])) { throw 'Orden incorrecto de operaciones.' }
}
Check-Startup 'build center' 1
Check-Startup 'up -d' 2
Check-Startup '' 0 $true

function node {
  $global:gameCenterStartupTestCalls.Add("$env:GAMECENTER_URL|$($args -join ' ')")
  $global:LASTEXITCODE = 0
}
$global:gameCenterStartupTestCalls.Clear()
$env:GAMECENTER_URL = 'http://192.168.1.90:3000'
& $startupScript -Local
if ($global:gameCenterStartupTestCalls.Count -ne 1 -or $global:gameCenterStartupTestCalls[0] -ne "$env:GAMECENTER_URL|server/index.mjs") {
  throw 'El arranque local no ha ejecutado Node con la URL configurada.'
}
Write-Output 'PowerShell: 5 escenarios correctos con Docker y Node simulados.'
