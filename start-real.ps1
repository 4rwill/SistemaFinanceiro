$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    $bundledNode = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin'
    if (Test-Path (Join-Path $bundledNode 'node.exe')) { $env:PATH = "$bundledNode;$env:PATH" }
    else { throw 'Node.js necessário para iniciar o app.' }
}
Write-Host 'Firebase REAL: sip-finance. Use sua conta Google real. Gravações afetam o banco real.' -ForegroundColor Yellow
& node (Join-Path $PSScriptRoot 'infra/emulators/local-server.mjs') --real
if ($LASTEXITCODE -ne 0) { throw 'Servidor não iniciou. Encerre a instância anterior que usa a porta 5174.' }
