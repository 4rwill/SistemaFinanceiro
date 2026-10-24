param([switch]$Access, [switch]$Serve, [switch]$Transition, [switch]$Activation)
$ErrorActionPreference = 'Stop'
$taskRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$originalPath = $env:PATH
$originalCache = $env:FIREBASE_EMULATORS_PATH
$originalCI = $env:CI
$javaPath = Join-Path $taskRoot '.local-tools/java21/jdk-21.0.12.1+1-jre/bin'
if (Test-Path (Join-Path $javaPath 'java.exe')) {
    $env:PATH = "$javaPath;$env:PATH"
}
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    throw 'Java 21 ou superior necessário no PATH ou em .local-tools/java21.'
}
$env:FIREBASE_EMULATORS_PATH = Join-Path $taskRoot '.local-tools/firebase-emulators'
$env:CI = 'true'
$cli = Join-Path $PSScriptRoot 'node_modules/firebase-tools/lib/bin/firebase.js'
if (-not (Test-Path $cli)) { throw 'Instale as dependências de infra/emulators antes de validar.' }
Push-Location $PSScriptRoot
try {
    $configFile = if ($Activation) { '../production/activation.firebase.json' } elseif ($Transition) { '../production/firebase.json' } elseif ($Access -or $Serve) { 'access.firebase.json' } else { 'firebase.json' }
    $testCommand = if ($Activation) { 'node access.test.mjs && node activation.test.mjs' } elseif ($Transition) { 'node transition.test.mjs' } elseif ($Serve) { 'node local-server.mjs' } elseif ($Access) { 'node access.test.mjs' } else { 'node validate.mjs' }
    & node $cli emulators:exec --only auth,firestore --project demo-sip-finance --config $configFile $testCommand
    if ($LASTEXITCODE -ne 0) { throw "Validação falhou: código $LASTEXITCODE" }
} finally {
    Pop-Location
    $env:PATH = $originalPath
    $env:FIREBASE_EMULATORS_PATH = $originalCache
    $env:CI = $originalCI
}
