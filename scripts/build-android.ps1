param(
  [ValidateSet('Debug', 'Release')] [string]$Variant = 'Debug',
  [string]$BuildRoot = 'C:\DayZeroBuild',
  [string]$Architectures = 'arm64-v8a,armeabi-v7a',
  [ValidateRange(1, 8)] [int]$Workers = 1,
  [switch]$StageOnly,
  [switch]$Offline,
  [switch]$Clean
)
$ErrorActionPreference = 'Stop'
$source = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$workspace = [IO.Path]::GetFullPath((Join-Path $source '..\..'))
if (!(Test-Path -LiteralPath "$workspace\work\android-sdk")) { $workspace = $source }
if (!(Test-Path -LiteralPath "$source\android\gradlew.bat")) {
  throw 'Native project missing. Run npm ci, then npx expo prebuild --platform android --no-install from the original app directory. Existing native projects do not need regeneration.'
}
$BuildRoot = [IO.Path]::GetFullPath($BuildRoot).TrimEnd('\')
if ($BuildRoot.Length -gt 35 -or $BuildRoot.Contains(' ') -or $BuildRoot -eq $source -or $BuildRoot -match '^[A-Za-z]:$' -or
    $BuildRoot.StartsWith($source + '\', [StringComparison]::OrdinalIgnoreCase) -or
    $source.StartsWith($BuildRoot + '\', [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Choose a separate, short physical build directory, such as C:\DayZeroBuild.'
}
$marker = Join-Path $BuildRoot '.dayzero-build-source.txt'
if (Test-Path -LiteralPath $BuildRoot) {
  if (!(Test-Path -LiteralPath $marker) -or (Get-Content -LiteralPath $marker -Raw).Trim() -ne $source) {
    throw "Refusing to overwrite an unowned build directory: $BuildRoot"
  }
} else {
  New-Item -ItemType Directory -Path $BuildRoot | Out-Null
  Set-Content -LiteralPath $marker -Value $source
}

# Back up native sources/configuration before any cache cleanup. No prebuild is needed.
$backup = Join-Path $workspace ('work\android-native-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup -Force | Out-Null
& robocopy "$source\android" "$backup\android" /E /XD build .cxx .gradle /NFL /NDL /NJH /NJS /R:1 /W:1 | Out-Null
if ($LASTEXITCODE -gt 7) { throw 'Native configuration backup failed.' }
Copy-Item -LiteralPath "$source\app.json" -Destination $backup
Copy-Item -LiteralPath "$source\modules" -Destination $backup -Recurse
Copy-Item -LiteralPath "$source\plugins" -Destination $backup -Recurse

# Keep package build/ folders: they contain shipped JavaScript. Only Android
# native build outputs are disposable. Use physical paths, not SUBST aliases.
# Protect caches created only in the staging checkout, too. A fresh source
# checkout may have no native build folders; /MIR must not delete staged ones.
$nativeBuildDirs = @(foreach ($dependencyRoot in @("$source\node_modules", "$BuildRoot\node_modules")) {
  if (Test-Path -LiteralPath $dependencyRoot) {
    Get-ChildItem -LiteralPath $dependencyRoot -Directory -Recurse -Filter build |
      Where-Object {
        $_.FullName -match '[\\/]android[\\/]' -or
        (Test-Path -LiteralPath (Join-Path $_.Parent.FullName 'build.gradle')) -or
        (Test-Path -LiteralPath (Join-Path $_.Parent.FullName 'build.gradle.kts'))
      } | ForEach-Object { $_.FullName }
  }
})
$excluded = @('.git', '.gradle', '.cxx', '.expo', '.firebase', "$source\work", "$source\dist", "$source\demo-dist", "$source\audit-dist",
  "$source\android\build", "$source\android\app\build") + $nativeBuildDirs
$excluded += @($excluded | Where-Object { $_.StartsWith($source) } | ForEach-Object { $_.Replace($source, $BuildRoot) })
# Mirror only the validated, owned build copy. This also removes obsolete app
# sources from earlier builds. Excluded native caches and the marker are kept.
# No operation deletes or moves anything from the original source directory.
& robocopy $source $BuildRoot /MIR /MT:8 /COPY:DAT /DCOPY:T /R:1 /W:1 /NFL /NDL /NJH /NJS /XD $excluded /XF *.log .dayzero-build-source.txt | Out-Null
if ($LASTEXITCODE -gt 7) { throw 'Build staging failed.' }
if ($StageOnly) { Write-Output "Source synchronized to $BuildRoot; native caches preserved."; return }

if ($Clean) {
  $cacheDirs = @("$BuildRoot\android\.gradle", "$BuildRoot\android\build", "$BuildRoot\android\app\build", "$BuildRoot\android\app\.cxx")
  $cacheDirs += @(Get-ChildItem -LiteralPath "$BuildRoot\node_modules" -Directory -Recurse |
    Where-Object { $_.Name -eq '.cxx' -or ($_.Name -eq 'build' -and $_.FullName -match '[\\/]android[\\/]') } |
    ForEach-Object { $_.FullName })
  foreach ($cache in $cacheDirs) {
    $resolved = [IO.Path]::GetFullPath($cache)
    if (!$resolved.StartsWith($BuildRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Unsafe cache path.' }
    if (Test-Path -LiteralPath $resolved) { Remove-Item -LiteralPath $resolved -Recurse -Force }
  }
}

# The local toolchain/cache may stay in the workspace. Unlike package discovery,
# Gradle/NDK accept a stable SDK/cache drive alias without realpath expansion.
$localTools = "$workspace\work"
if (Test-Path -LiteralPath "$localTools\android-sdk") {
  $mapping = ((& subst | Where-Object { $_ -match '^S:\\:' }) | Out-String).Trim()
  if (!$mapping -and !(Test-Path 'S:\')) {
    & subst S: $workspace
    if ($LASTEXITCODE -ne 0) { throw 'Unable to create the short toolchain path S:.' }
    $mapping = ((& subst | Where-Object { $_ -match '^S:\\:' }) | Out-String).Trim()
  }
  if ($mapping -and $mapping.EndsWith($workspace, [StringComparison]::OrdinalIgnoreCase)) { $localTools = 'S:\work' }
}
if (Test-Path -LiteralPath "$localTools\jdk\jdk-21.0.12.1+1") { $env:JAVA_HOME = "$localTools\jdk\jdk-21.0.12.1+1" }
if (Test-Path -LiteralPath "$localTools\android-sdk") { $env:ANDROID_HOME = "$localTools\android-sdk" }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (!$env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME = "$localTools\gradle" }
$nodeDir = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin'
if (!(Get-Command node -ErrorAction SilentlyContinue) -and (Test-Path -LiteralPath $nodeDir)) { $env:Path = "$nodeDir;" + $env:Path }
$env:Path = "$env:JAVA_HOME\bin;" + $env:Path
$env:EXPO_NO_TELEMETRY = '1'
$env:__UNSAFE_EXPO_HOME_DIRECTORY = "$workspace\work\expo-home"
$env:ANDROID_USER_HOME = "$workspace\work\android-user"
$env:SENTRY_DISABLE_AUTO_UPLOAD = 'true'
if ($Variant -eq 'Release') {
  $signingPath = Join-Path $workspace 'work\release-signing.json'
  if (!(Test-Path -LiteralPath $signingPath)) { throw 'Production signing credentials are missing: work/release-signing.json' }
  $releaseSigning = Get-Content -LiteralPath $signingPath -Raw | ConvertFrom-Json
  $env:DAYZERO_KEYSTORE_FILE = $releaseSigning.keystore
  $env:DAYZERO_KEYSTORE_PASSWORD = $releaseSigning.password
  $env:DAYZERO_KEY_ALIAS = $releaseSigning.alias
  $env:DAYZERO_KEY_PASSWORD = $releaseSigning.password
}
$env:NODE_ENV = 'production'
$env:CI = '1'
$ninja = Join-Path $env:ANDROID_HOME 'cmake\3.22.1\bin\ninja.exe'
$ninjaVersion = & $ninja --version
if ([version]$ninjaVersion -lt [version]'1.12.0') { throw 'Install Ninja >=1.12.0 in the SDK CMake bin directory before building.' }
$log = Join-Path $workspace "work\android-$($Variant.ToLower())-build.log"
Push-Location "$BuildRoot\android"
try {
  $offlineArgs = @(); if ($Offline) { $offlineArgs = @('--offline') }
  & .\gradlew.bat ":app:assemble$Variant" @offlineArgs --no-daemon "--max-workers=$Workers" "-PreactNativeArchitectures=$Architectures" --console=plain --info --stacktrace 2>&1 | Tee-Object -FilePath $log
  if ($LASTEXITCODE -ne 0) { throw "Android build failed. See $log" }
  $apk = "$BuildRoot\android\app\build\outputs\apk\$($Variant.ToLower())\app-$($Variant.ToLower()).apk"
  if (!(Test-Path -LiteralPath $apk)) { throw 'Gradle returned success but the APK is missing.' }
  $destination = Join-Path (Split-Path $source -Parent) "DayZero-Android-$Variant.apk"
  Copy-Item -LiteralPath $apk -Destination $destination -Force
  Get-Item -LiteralPath $destination | Select-Object FullName,Length
  Get-FileHash -LiteralPath $destination -Algorithm SHA256
} finally { Pop-Location }
