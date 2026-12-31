$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force -Path $dist | Out-Null

$plugins = @('qq', 'kugou', 'bodian', 'bilibili', 'fnos', 'lx')
foreach ($name in $plugins) {
    $dir = Join-Path $root $name
    $manifestPath = Join-Path $dir 'plugin.json'
    $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $ver = [string]$manifest.version
    if (-not $ver) { throw "Missing version in $manifestPath" }

    Get-ChildItem -LiteralPath $dist -Filter "cloudy-plugin-$name-v*.zip" -ErrorAction SilentlyContinue | ForEach-Object {
        Remove-Item -LiteralPath $_.FullName -Force
    }
    $zip = Join-Path $dist "cloudy-plugin-$name-v$ver.zip"
    Compress-Archive -Path $manifestPath, (Join-Path $dir 'index.js') -DestinationPath $zip -CompressionLevel Optimal
    $item = Get-Item -LiteralPath $zip
    $hash = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash
    Write-Host ("packed {0,-38} {1,8} bytes  sha256={2}" -f $item.Name, $item.Length, $hash)
}
