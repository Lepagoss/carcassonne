[CmdletBinding()]
param(
    [string]$WorkDir,
    [string[]]$DataRoot,
    [string[]]$Teacher,
    [string]$ReanalyseShard,
    [string]$ShardSha256,
    [ValidateRange(1,72)][int]$MaxGpuC = 72,
    [switch]$PrepareOnly
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$runner = Join-Path $repo 'cpp_core/pc_pipeline.py'
$arguments = @($runner, '--max-gpu-c', "$MaxGpuC")
if ($WorkDir) { $arguments += @('--work-dir', $WorkDir) }
foreach ($root in $DataRoot) { if ($root) { $arguments += @('--data-root', $root) } }
if ($ReanalyseShard) {
    if ($ShardSha256 -notmatch "^[a-fA-F0-9]{64}$" -or (Get-FileHash -LiteralPath $ReanalyseShard -Algorithm SHA256).Hash -ne $ShardSha256) { throw "Reanalyse shard SHA-256 mismatch" }
    $arguments += @("--teacher", $ReanalyseShard)
}
foreach ($file in $Teacher) { if ($file) { $arguments += @('--teacher', $file) } }
if ($PrepareOnly) { $arguments += '--prepare-only' }
$python = Get-Command python -CommandType Application -TotalCount 1 -ErrorAction SilentlyContinue
if ($python -and $python.Source -notlike '*WindowsApps*') {
    & $python.Source @arguments
} elseif (Get-Command py -ErrorAction SilentlyContinue) {
    & py -3 @arguments
} else {
    throw 'Install Python 3.11 or later with NumPy and CUDA PyTorch.'
}
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
