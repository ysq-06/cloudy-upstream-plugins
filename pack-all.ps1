$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force -Path $dist | Out-Null

$plugins = @('qq', 'kugou', 'bodian', 'bilibili', 'fnos', 'lx')
foreach ($name in $plugins) {
    $dir = Join-Path $root $name
    $zip = Join-Path $dist "cloudy-plugin-$name-v1.2.0.zip"
    if (Test-Path $zip) { Remove-Item -LiteralPath $zip -Force }
    Compress-Archive -Path (Join-Path $dir 'plugin.json'), (Join-Path $dir 'index.js') -DestinationPath $zip -CompressionLevel Optimal
    $item = Get-Item $zip
    $hash = (Get-FileHash $item.FullName -Algorithm SHA256).Hash
    Write-Host ("packed {0,-38} {1,8} bytes  sha256={2}" -f $item.Name, $item.Length, $hash)
}
