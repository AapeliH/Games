# Minimal static file server for the Godot web export.
# Usage: powershell -File tools/webserver.ps1  (serves export/web on http://localhost:8765/)
param(
	[string]$Root = (Join-Path (Split-Path -Parent $PSScriptRoot) "export\web"),
	[int]$Port = 8765
)

$types = @{
	".html"        = "text/html"
	".js"          = "text/javascript"
	".wasm"        = "application/wasm"
	".png"         = "image/png"
	".svg"         = "image/svg+xml"
	".ico"         = "image/x-icon"
	".json"        = "application/json"
	".manifest"    = "application/manifest+json"
	".webmanifest" = "application/manifest+json"
	".pck"         = "application/octet-stream"
	".data"        = "application/octet-stream"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $Root at http://localhost:$Port/  (Ctrl+C in this terminal to stop)"

while ($listener.IsListening) {
	$ctx = $listener.GetContext()
	try {
		$path = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
		if ($path -eq "/" -or $path -eq "") { $path = "/index.html" }
		$file = Join-Path $Root ($path -replace "/", "\")
		if (Test-Path $file -PathType Leaf) {
			$bytes = [System.IO.File]::ReadAllBytes($file)
			$ext = [System.IO.Path]::GetExtension($file).ToLowerInvariant()
			if ($types.ContainsKey($ext)) { $ctx.Response.ContentType = $types[$ext] }
			else { $ctx.Response.ContentType = "application/octet-stream" }
			# Dev server: never let the browser cache stale builds.
			$ctx.Response.Headers["Cache-Control"] = "no-store, must-revalidate"
			$ctx.Response.Headers["Pragma"] = "no-cache"
			$ctx.Response.ContentLength64 = $bytes.Length
			if ($ctx.Request.HttpMethod -ne "HEAD") {
				$ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
			}
		}
		else {
			$ctx.Response.StatusCode = 404
		}
	}
	catch {
		try { $ctx.Response.StatusCode = 500 } catch { }
	}
	finally {
		$ctx.Response.Close()
	}
}