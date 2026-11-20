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
Check-Startup '' 4
$expected = @('build center', 'stop center', 'run --rm --no-deps -T --entrypoint node center scripts/recreate-games.mjs', 'up -d --no-build --force-recreate center')
for ($index = 0; $index -lt $expected.Count; $index++) {
  if (-not $global:gameCenterStartupTestCalls[$index].EndsWith($expected[$index])) { throw 'Orden incorrecto de operaciones.' }
}
Check-Startup 'build center' 1
Check-Startup 'recreate-games.mjs' 3
Check-Startup '' 0 $true
Write-Output 'PowerShell: 4 escenarios correctos con Docker simulado.'
