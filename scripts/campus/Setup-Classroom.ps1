[CmdletBinding()]
param(
  [ValidateSet('Tutor','Trading','Language','Tech')][string]$Station='Tutor',
  [string]$Plan,
  [switch]$TradingWall,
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
if ($Plan) {
  $spec = Get-Content -LiteralPath $Plan -Raw | ConvertFrom-Json
  if ($spec.version -ne 1) { throw 'Unknown installation plan' }
  $options = $spec.options
  foreach ($item in @('monitor','radius','omada','video','board','audio','documents','recording','desk')) {
    $v = $options.$item
    if (($v -isnot [int] -and $v -isnot [long]) -or $v -notin @(0,1)) { throw "Review plan entry $item" }
  }
  if ($options.audio) { $packages.Language = @() }
  if ($options.documents) {
    $packages.Tutor = @('OBSProject.OBSStudio','VideoLAN.VLC')
    Write-Host 'Use the approved office web service. Verify sign-in and document permissions.'
  }
  if ($options.recording) { Write-Host 'Local capture only. Verify the approved private upload destination separately.' }
  if ($TradingWall -and $options.desk) { throw 'Independent display plan selected. Omit -TradingWall and run on each tutor PC.' }
}
if ($TradingWall) {
  Add-Type -AssemblyName System.Windows.Forms
  $displays = @([System.Windows.Forms.Screen]::AllScreens)
  $displays | Select-Object DeviceName, Bounds, Primary
  if ($displays.Count -lt 3) { Write-Warning 'Select Extend and verify three active outputs before teaching.' }
  Write-Host 'Confirm 3840 x 2160 at 60 Hz on each TCL in Advanced display. Map each USB overlay with Tablet PC Settings and test corners.'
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
if ($Station -eq 'Tutor' -and $Plan -and $options.board) {
  Write-Host 'Use the browser board at Classroom screen. Verify permissions and test OBS separately.'
} elseif ($Station -eq 'Tutor') { Write-Host 'Install OpenBoard from https://openboard.ch/download.en.html and configure OBS before Start-Lesson.ps1.' }
