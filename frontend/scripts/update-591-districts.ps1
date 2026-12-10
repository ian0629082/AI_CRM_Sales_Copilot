# 一次性從 591 公開網站地圖更新行政區代碼；不讀取房源列表或物件內容。
$ErrorActionPreference = 'Stop'
$cityByRegion = @{
  1 = '台北市'; 2 = '基隆市'; 3 = '新北市'; 4 = '新竹市'; 5 = '新竹縣'
  6 = '桃園市'; 7 = '苗栗縣'; 8 = '台中市'; 10 = '彰化縣'; 11 = '南投縣'
  12 = '嘉義市'; 13 = '嘉義縣'; 14 = '雲林縣'; 15 = '台南市'; 17 = '高雄市'
  19 = '屏東縣'; 21 = '宜蘭縣'; 22 = '台東縣'; 23 = '花蓮縣'
  24 = '澎湖縣'; 25 = '金門縣'; 26 = '連江縣'
}

$page = Invoke-WebRequest -Uri 'https://www.591.com.tw/sitemap.html' -UseBasicParsing -TimeoutSec 30
$links = [regex]::Matches(
  $page.Content,
  '<a\s+href="https?://sale\.591\.com\.tw/house-rentSale-(\d+)\.html\?sectionid=(\d+)"[^>]*>([^<]+)</a>'
)
if ($links.Count -lt 350) { throw "591 網站地圖行政區數量異常：$($links.Count)" }

$districts = foreach ($link in $links) {
  $regionId = [int]$link.Groups[1].Value
  if (-not $cityByRegion.ContainsKey($regionId)) { throw "未知縣市代碼：$regionId" }
  [pscustomobject]@{
    city = $cityByRegion[$regionId]
    regionId = $regionId
    district = [System.Net.WebUtility]::HtmlDecode($link.Groups[3].Value)
    sectionId = [int]$link.Groups[2].Value
  }
}

$target = Join-Path $PSScriptRoot '..\src\lib\591-districts.json'
$districts | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath $target -Encoding utf8
Write-Output "已更新 $($districts.Count) 個行政區：$target"
