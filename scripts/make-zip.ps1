$ProgressPreference = 'SilentlyContinue'
$cwd = (Get-Location).Path

$staging = Join-Path $cwd "dist_update"
if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item -ItemType Directory -Path (Join-Path $staging "assets") -Force | Out-Null
Copy-Item (Join-Path $cwd "dist/index.html") (Join-Path $staging "index.html") -Force
Copy-Item (Join-Path $cwd "dist/.htaccess") (Join-Path $staging ".htaccess") -Force
Copy-Item (Join-Path $cwd "dist/assets/index-*.js") (Join-Path $staging "assets/") -Force

$zipFile = Join-Path $cwd "blog_update.zip"
if (Test-Path $zipFile) { Remove-Item $zipFile -Force }
Compress-Archive -Path "$staging/*" -DestinationPath $zipFile -Force
Remove-Item $staging -Recurse -Force

# Also package cpanel_upload.zip
Copy-Item (Join-Path $cwd "public/.htaccess") (Join-Path $cwd "dist/.htaccess") -Force -ErrorAction SilentlyContinue
$cpanelZip = Join-Path $cwd "cpanel_upload.zip"
try {
  if (Test-Path $cpanelZip) { Remove-Item $cpanelZip -Force -ErrorAction Stop }
  Compress-Archive -Path (Join-Path $cwd "dist/*") -DestinationPath $cpanelZip -Force
} catch {
  $cpanelAlt = Join-Path $cwd "cpanel_upload_latest.zip"
  if (Test-Path $cpanelAlt) { Remove-Item $cpanelAlt -Force -ErrorAction SilentlyContinue }
  Compress-Archive -Path (Join-Path $cwd "dist/*") -DestinationPath $cpanelAlt -Force
  Write-Host "Wrote to cpanel_upload_latest.zip because cpanel_upload.zip is open in another program"
}

Write-Host "Done"
