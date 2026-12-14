param(
  [Parameter(Mandatory = $true)][string]$InputZip,
  [Parameter(Mandatory = $true)][string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($env:PFX_BASE64) -or [string]::IsNullOrWhiteSpace($env:PFX_PASSWORD)) {
  throw 'PFX_BASE64 and PFX_PASSWORD must both be configured as GitHub Actions secrets.'
}

$resolvedZip = (Resolve-Path -LiteralPath $InputZip).Path
$stage = Join-Path $env:RUNNER_TEMP 'kupol-authenticode-stage'
$pfxPath = Join-Path $env:RUNNER_TEMP 'kupol-code-signing.pfx'
$certificate = $null
$pfxBytes = $null

try {
  Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Force -Path $stage | Out-Null
  Expand-Archive -LiteralPath $resolvedZip -DestinationPath $stage -Force

  $pfxBytes = [Convert]::FromBase64String($env:PFX_BASE64)
  [IO.File]::WriteAllBytes($pfxPath, $pfxBytes)
  $flags = [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::Exportable
  $certificate = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($pfxPath, $env:PFX_PASSWORD, $flags)
  if (-not $certificate.HasPrivateKey) { throw 'The PFX does not contain a private key.' }
  $now = [DateTime]::UtcNow
  if ($now -lt $certificate.NotBefore.ToUniversalTime() -or $now -gt $certificate.NotAfter.ToUniversalTime()) {
    throw 'The code-signing certificate is not currently valid.'
  }

  $ekuExtension = $certificate.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.37' } | Select-Object -First 1
  $hasCodeSigningEku = $false
  if ($ekuExtension) {
    $typedEku = [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($ekuExtension, $ekuExtension.Critical)
    $hasCodeSigningEku = @($typedEku.EnhancedKeyUsages | Where-Object { $_.Value -eq '1.3.6.1.5.5.7.3.3' }).Count -gt 0
  }
  if (-not $hasCodeSigningEku) { throw 'The certificate is missing the Code Signing EKU (1.3.6.1.5.5.7.3.3).' }

  $appDirectory = Join-Path $stage 'Kupol'
  $exe = Join-Path $appDirectory 'Kupol.exe'
  if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Expected executable not found in the package: $exe" }

  $programFilesX86 = [Environment]::GetEnvironmentVariable('ProgramFiles(x86)')
  $sdkRoot = Join-Path $programFilesX86 'Windows Kits\10\bin'
  $signTool = Get-ChildItem -Path $sdkRoot -Filter signtool.exe -Recurse -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match '\\x64\\signtool\.exe$' } |
    Sort-Object { [version]($_.Directory.Parent.Name) } -Descending |
    Select-Object -First 1
  if (-not $signTool) { throw "Windows SDK SignTool was not found under $sdkRoot." }

  $executables = @(Get-ChildItem -Path $stage -Filter '*.exe' -File -Recurse)
  if ($executables.Count -eq 0) { throw 'No Windows executable files were found to sign.' }
  foreach ($file in $executables) {
    & $signTool.FullName sign /f $pfxPath /p $env:PFX_PASSWORD /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /d 'Купол' /du 'https://github.com/paulafanasyev/3-' $file.FullName
    if ($LASTEXITCODE -ne 0) { throw "SignTool signing failed for $($file.Name), exit code $LASTEXITCODE." }

    & $signTool.FullName verify /pa /all /v $file.FullName
    if ($LASTEXITCODE -ne 0) { throw "SignTool verification failed for $($file.Name), exit code $LASTEXITCODE." }

    $signature = Get-AuthenticodeSignature -FilePath $file.FullName
    if ($signature.Status -ne 'Valid' -or -not $signature.SignerCertificate) {
      throw "Windows Authenticode status is not Valid for $($file.Name): $($signature.Status)."
    }
    if (-not $signature.TimeStamperCertificate) { throw "RFC 3161 timestamp is missing from $($file.Name)." }
    Write-Host "AUTHENTICODE PASS: $($file.Name); signer=$($signature.SignerCertificate.Subject); thumbprint=$($signature.SignerCertificate.Thumbprint)"
  }

  $readmePath = Join-Path $stage 'Как запустить.txt'
  $readme = Get-Content -LiteralPath $readmePath -Raw
  $readme = $readme.Replace('файл не подписан сертификатом, это ожидаемо.', 'файл подписан сертификатом; SmartScreen может ещё накапливать репутацию файла.')
  Set-Content -LiteralPath $readmePath -Value $readme -Encoding utf8

  New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
  $zipPath = Join-Path $OutputDirectory 'Kupol-win64.zip'
  Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)
  $hash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
  "$hash  Kupol-win64.zip" | Set-Content -LiteralPath (Join-Path $OutputDirectory 'Kupol-win64.zip.sha256') -Encoding ascii
  Write-Host "Signed Windows package SHA-256: $hash"
}
finally {
  if ($certificate) { $certificate.Dispose() }
  if ($pfxBytes) { [Array]::Clear($pfxBytes, 0, $pfxBytes.Length) }
  if (Test-Path -LiteralPath $pfxPath) { Remove-Item -LiteralPath $pfxPath -Force }
  Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
  [Environment]::SetEnvironmentVariable('PFX_BASE64', $null)
  [Environment]::SetEnvironmentVariable('PFX_PASSWORD', $null)
}
