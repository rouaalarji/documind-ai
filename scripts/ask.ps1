# Usage : .\scripts\ask.ps1 -Email moi@exemple.com -Password "mon-mot-de-passe" -Question "De quoi parle le document ?"
param(
    [Parameter(Mandatory = $true)][string]$Email,
    [Parameter(Mandatory = $true)][string]$Password,
    [string]$Question = "De quoi parle ce document ?",
    [string]$Api = "http://localhost:8000"
)

[Console]::OutputEncoding = [Text.Encoding]::UTF8
$script:headers = @{}

function Call($method, $path, $body) {
    $params = @{ Method = $method; Uri = "$Api$path"; Headers = $script:headers; UseBasicParsing = $true }
    if ($null -ne $body) {
        $params.Body = [Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 5))
        $params.ContentType = "application/json; charset=utf-8"
    }
    $r = Invoke-WebRequest @params
    [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
}

$login = Call "Post" "/auth/login" @{ email = $Email; password = $Password }
$script:headers = @{ Authorization = "Bearer $($login.access_token)" }

$conv = Call "Post" "/conversations" @{}
$answer = Call "Post" "/conversations/$($conv.id)/messages" @{ content = $Question; stream = $false }

Write-Host "`nQuestion : $Question`n"
Write-Host "Réponse :`n$($answer.content)`n"
foreach ($s in $answer.sources) {
    Write-Host ("[{0}] {1}, page {2} (similarité {3})" -f $s.index, $s.filename, $s.page, $s.score)
}
