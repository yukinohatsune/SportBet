Add-Type -AssemblyName System.Drawing

function Compress-Jpg {
    param(
        [string]$Path,
        [int]$MaxEdge,
        [long]$Quality
    )

    $img = [System.Drawing.Image]::FromFile((Resolve-Path $Path))
    $ratio = [Math]::Min($MaxEdge / $img.Width, $MaxEdge / $img.Height)
    if ($ratio -ge 1) { $ratio = 1 }
    $w = [int]($img.Width * $ratio)
    $h = [int]($img.Height * $ratio)

    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.DrawImage($img, 0, 0, $w, $h)

    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $params = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, $Quality)

    $resolved = Resolve-Path $Path
    $tmp = "$resolved.tmp.jpg"
    $bmp.Save($tmp, $codec, $params)

    $g.Dispose()
    $bmp.Dispose()
    $img.Dispose()

    Move-Item -Force $tmp $resolved
    $newSize = (Get-Item $resolved).Length
    Write-Output "$Path -> ${w}x${h}, $([math]::Round($newSize / 1KB, 1)) KB"
}

Compress-Jpg "E:\Workplace\IDEA\SpringBoot\Scaffold\src\assets\images\avatar\avatar.jpg" 480 82
Compress-Jpg "E:\Workplace\IDEA\SpringBoot\Scaffold\src\assets\images\avatar\ruanmei.jpg" 960 80
