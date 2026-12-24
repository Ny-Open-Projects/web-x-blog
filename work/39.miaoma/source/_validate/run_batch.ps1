param(
  [switch]$All,
  [int]$From = 0,
  [int]$Only = 0,
  [switch]$Force,
  [int]$Limit = 0,
  [switch]$Seed,
  [switch]$List
)

# 控制台按 UTF-8 输出，避免中文乱码
try { chcp 65001 | Out-Null } catch {}
try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  $OutputEncoding = [System.Text.Encoding]::UTF8
} catch {}

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$runner = Join-Path $here 'batch_runner.py'

$py = (Get-Command python -ErrorAction SilentlyContinue)
if (-not $py) { $py = (Get-Command py -ErrorAction SilentlyContinue) }
if (-not $py) { Write-Host '找不到 python，请先确认 python 在 PATH 里'; exit 1 }

$a = @($runner)
if ($All)   { $a += '--all' }
if ($From -gt 0) { $a += @('--from', "$From") }
if ($Only -gt 0) { $a += @('--only', "$Only") }
if ($Force) { $a += '--force' }
if ($Limit -gt 0) { $a += @('--limit', "$Limit") }
if ($Seed)  { $a += '--seed' }
if ($List)  { $a += '--list' }
if ($a.Count -eq 1) { $a += '--all' }

& $py.Source @a
exit $LASTEXITCODE
