# Run only as the teacher. Never schedule at Windows login.
$ErrorActionPreference = 'Stop'
$obsDir = Join-Path $env:ProgramFiles 'obs-studio\bin\64bit'
$obs = Join-Path $obsDir 'obs64.exe'
if (!(Test-Path -LiteralPath $obs)) { throw 'Install OBS Studio in the standard x64 location.' }
if (Get-Process -Name obs64 -ErrorAction SilentlyContinue) { throw 'OBS is open. Check the preview and start manually.' }
$root = Join-Path $env:APPDATA 'obs-studio\basic'
$profiles = @(Get-ChildItem -Path "$root\profiles\*\basic.ini" -File | Where-Object {
  Select-String -LiteralPath $_.FullName -Pattern '^Name=UniPathway$' -Quiet
})
$scenes = @(Get-ChildItem -Path "$root\scenes\*.json" -File | Where-Object {
  (Get-Content -Raw -LiteralPath $_.FullName | ConvertFrom-Json).name -ceq 'UniPathway'
})
if ($profiles.Count -ne 1 -or $scenes.Count -ne 1) { throw 'Check the UniPathway profile and scene collection in OBS before recording.' }
$collection = Get-Content -Raw -LiteralPath $scenes[0].FullName | ConvertFrom-Json
if ('Lesson' -cnotin $collection.scene_order.name) { throw 'Create and test the Lesson scene first.' }
Write-Host 'Confirm approved recording, notice, safe Lesson preview, correct microphone and private destination. Stop in OBS at the end.'
if ((Read-Host 'Type RECORD to start') -cne 'RECORD') { return }
Start-Process -FilePath $obs -WorkingDirectory $obsDir -ArgumentList '--profile UniPathway --collection UniPathway --scene Lesson --startrecording'
Write-Host 'Check the OBS red recording indicator, timer and audio meter. Launch alone does not confirm capture.'
