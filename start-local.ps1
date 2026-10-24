$ErrorActionPreference = 'Stop'
# Usa o Node do PATH ou o runtime já disponível nesta estação.
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    $bundledNode = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin'
    if (Test-Path (Join-Path $bundledNode 'node.exe')) { $env:PATH = "$bundledNode;$env:PATH" }
    else { throw 'Node.js necessário para iniciar o ambiente local.' }
}
& (Join-Path $PSScriptRoot 'infra/emulators/validate.ps1') -Serve
