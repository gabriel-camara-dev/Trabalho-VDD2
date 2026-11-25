# Baixa os CSVs do InfoDengue (92 municípios do RJ, dengue, chikungunya e zika) para data\brutos
# Rodar: powershell -ExecutionPolicy Bypass -File scripts\baixar_dados.ps1

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$raiz = Split-Path -Parent $PSScriptRoot
$destino = Join-Path $raiz "data\brutos"
New-Item -ItemType Directory -Force -Path $destino | Out-Null

$geocodigos = @(
  3300100,3300159,3300209,3300225,3300233,3300258,3300308,3300407,3300456,3300506,
  3300605,3300704,3300803,3300902,3300936,3300951,3301009,3301108,3301157,3301207,
  3301306,3301405,3301504,3301603,3301702,3301801,3301850,3301876,3301900,3302007,
  3302056,3302106,3302205,3302254,3302270,3302304,3302403,3302452,3302502,3302601,
  3302700,3302809,3302858,3302908,3303005,3303104,3303203,3303302,3303401,3303500,
  3303609,3303708,3303807,3303856,3303906,3303955,3304003,3304102,3304110,3304128,
  3304144,3304151,3304201,3304300,3304409,3304508,3304524,3304557,3304607,3304706,
  3304755,3304805,3304904,3305000,3305109,3305133,3305158,3305208,3305307,3305406,
  3305505,3305554,3305604,3305703,3305752,3305802,3305901,3306008,3306107,3306156,
  3306206,3306305
)
$doencas = @("dengue", "chikungunya", "zika")
$anoFinal = (Get-Date).Year

$total = $geocodigos.Count * $doencas.Count
$feitos = 0
$falhas = @()

foreach ($doenca in $doencas) {
  foreach ($geo in $geocodigos) {
    $feitos++
    $arquivo = Join-Path $destino "$($doenca)_$($geo).csv"

    # Pula o que já baixou
    if ((Test-Path $arquivo) -and ((Get-Item $arquivo).Length -gt 1000)) { continue }

    $url = "https://info.dengue.mat.br/api/alertcity?geocode=$geo&disease=$doenca&format=csv" +
           "&ew_start=1&ew_end=53&ey_start=2015&ey_end=$anoFinal"

    $ok = $false
    for ($tentativa = 1; $tentativa -le 3 -and -not $ok; $tentativa++) {
      try {
        Invoke-WebRequest -Uri $url -OutFile $arquivo -UseBasicParsing -TimeoutSec 90
        $ok = $true
      } catch {
        Start-Sleep -Seconds (3 * $tentativa)
      }
    }
    if (-not $ok) { $falhas += "$doenca $geo" }

    Write-Host ("[{0}/{1}] {2} {3} {4}" -f $feitos, $total, $doenca, $geo, $(if ($ok) { "ok" } else { "FALHOU" }))
    Start-Sleep -Milliseconds 300
  }
}

if ($falhas.Count -gt 0) {
  Write-Host ""
  Write-Host "Falharam $($falhas.Count) downloads. Rode o script de novo para tentar só esses:"
  $falhas | ForEach-Object { Write-Host "  $_" }
} else {
  Write-Host ""
  Write-Host "Pronto! Arquivos em $destino"
}
