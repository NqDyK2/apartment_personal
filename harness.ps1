<#
.SYNOPSIS
  Convenience PowerShell wrapper for the Motel Agent Harness CLI.
.EXAMPLE
  .\harness.ps1 status
  .\harness.ps1 verify
  .\harness.ps1 new-spec room-catalog "Quản lý danh mục khu trọ và phòng"
#>
param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$ArgsList
)

node "$PSScriptRoot\scripts\harness.mjs" @ArgsList
exit $LASTEXITCODE
