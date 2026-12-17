[CmdletBinding()]
param(
  [ValidateSet('Tutor','Trading','Language','Tech')][string]$Station='Tutor',
  [switch]$Install
)
$ErrorActionPreference = 'Stop'
$routes = @{
  Tutor = @('classroom-screen','labs/teach')
  Trading = @('student/trading-lab')
  Language = @('labs/language')
  Tech = @('labs/tech')
}
$packages = @{
  Tutor = @('OBSProject.OBSStudio','VideoLAN.VLC','TheDocumentFoundation.LibreOffice')
  Trading = @()
  Language = @('Audacity.Audacity')
  Tech = @()
}
Write-Host "Checking $Station on this PC. Use the intended Windows profile."
Get-CimInstance Win32_VideoController | Select-Object Name, CurrentHorizontalResolution, CurrentVerticalResolution
Get-CimInstance Win32_SoundDevice | Select-Object Name, Status
Get-PnpDevice -PresentOnly | Where-Object { $_.Class -eq 'Camera' -or $_.FriendlyName -like '*touch screen*' } | Select-Object FriendlyName, Status
foreach ($id in $packages[$Station]) {
  if ($Install) {
    $present = winget list --id $id --exact --source winget --disable-interactivity
    if ($LASTEXITCODE -eq 0) { Write-Host "Already installed $id"; continue }
    winget install --id $id --exact --source winget --no-upgrade
    if ($LASTEXITCODE -ne 0) { throw "Check WinGet result for $id before continuing." }
  } else {
    Write-Host "Check package $id"
    if (Get-Command winget -ErrorAction SilentlyContinue) { winget list --exact --id $id --source winget --disable-interactivity }
  }
}
foreach ($route in $routes[$Station]) {
  $address = "https://unipathway.pk/$route"
  Write-Host $address
  if ($Install) {
    $file = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) ("UniPathway-" + $route.Replace('/','-') + '.url')
    $content = "[InternetShortcut]`r`nURL=$address"
    if (Test-Path -LiteralPath $file) {
      if ((Get-Content -LiteralPath $file -Raw).Trim() -cne $content) { throw "Review existing shortcut $file" }
    } else {
      New-Item -ItemType File -Path $file -Value $content | Out-Null
    }
  }
}
if ($Station -eq 'Tutor') { Write-Host 'Install OpenBoard from https://openboard.ch/download.en.html and configure OBS before Start-Lesson.ps1.' }
