# Abre la web en este ordenador: http://localhost:8123/web/   (Ctrl+C para parar)
$raiz = [IO.Path]::GetFullPath($PSScriptRoot)
$tipos = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.sql'='text/plain; charset=utf-8' }
$s = New-Object Net.HttpListener
$s.Prefixes.Add('http://localhost:8123/')
$s.Start()
Write-Host 'Web:     http://localhost:8123/web/'
Write-Host 'Pruebas: http://localhost:8123/pruebas/'
while ($s.IsListening) {
  $c = $s.GetContext()
  try {
    $ruta = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath)
    if ($ruta -eq '/') { $c.Response.Redirect('/web/'); continue }
    if ($ruta.EndsWith('/')) { $ruta += 'index.html' }
    $f = [IO.Path]::GetFullPath((Join-Path $raiz $ruta.TrimStart('/')))
    $tipo = $tipos[[IO.Path]::GetExtension($f)]
    if ($tipo -and $f.StartsWith($raiz + '\') -and (Test-Path -LiteralPath $f -PathType Leaf)) {
      $b = [IO.File]::ReadAllBytes($f)
      $c.Response.ContentType = $tipo
      $c.Response.Headers['Cache-Control'] = 'no-store'
      $c.Response.OutputStream.Write($b, 0, $b.Length)
    } else { $c.Response.StatusCode = 404 }
  } catch { Write-Host $_ } finally { try { $c.Response.Close() } catch {} }
}
