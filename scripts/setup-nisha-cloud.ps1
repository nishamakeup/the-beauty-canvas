# THE BEAUTY CANVAS — One-Shot Cloud Setup Script for Nisha (ns1447688@gmail.com)
# Run from D:\beauty-canvas in PowerShell: .\scripts\setup-nisha-cloud.ps1

$ErrorActionPreference = "Stop"
Set-Location "D:\beauty-canvas"

function New-RandomSecret([int]$len = 32) {
  $chars = (48..57) + (65..90) + (97..122)
  return -join ($chars | Get-Random -Count $len | ForEach-Object { [char]$_ })
}

Write-Host "`n=== THE BEAUTY CANVAS — Cloud Bootstrap ===" -ForegroundColor Cyan
$ownerEmail = Read-Host "0. Enter Nisha's Studio Email (e.g. ns1447688@gmail.com)"
$projectRef = Read-Host "1. Enter Supabase Project Ref (e.g. abcdefghijklmnop)"
$anonKey = Read-Host "2. Enter Supabase Public Anon Key"
$siteUrl = Read-Host "3. Enter Cloudflare Pages URL (or press Enter for https://the-beauty-canvas.pages.dev)"
if ([string]::IsNullOrWhiteSpace($siteUrl)) { $siteUrl = "https://the-beauty-canvas.pages.dev" }

$spreadsheetId = Read-Host "4. Enter Google Sheets Spreadsheet ID (or press Enter to configure later)"
$firebaseProjectId = Read-Host "5. Enter Firebase Project ID (or press Enter to configure later)"
$firebaseJsonPath = Read-Host "6. Enter path to Firebase Admin Service Account JSON (or press Enter to skip)"
$sheetsJsonPath = Read-Host "7. Enter path to Google Sheets Service Account JSON (or press Enter to skip)"
$appsScriptEmailUrl = Read-Host "8. Enter Apps Script Email Web App URL (or press Enter to skip)"
$adminPassword = Read-Host "9. Enter desired Android App Admin Password for $ownerEmail (min 10 chars)" -AsSecureString
$adminPasswordPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($adminPassword)
)

$supabaseUrl = "https://$projectRef.supabase.co"
$onboardingSecret = New-RandomSecret 32
$webhookSecret = New-RandomSecret 32

Write-Host "`nWriting local .env files (gitignored)..." -ForegroundColor Yellow
Set-Content -Path "apps\website\.env" -Value @"
VITE_SUPABASE_URL=$supabaseUrl
VITE_SUPABASE_ANON_KEY=$anonKey
VITE_SITE_URL=$siteUrl
"@

Set-Content -Path "apps\android\.env" -Value @"
EXPO_PUBLIC_SUPABASE_URL=$supabaseUrl
EXPO_PUBLIC_SUPABASE_ANON_KEY=$anonKey
EXPO_PUBLIC_WEBSITE_URL=$siteUrl
"@

Write-Host "`nLinking & pushing Supabase migrations..." -ForegroundColor Yellow
npx supabase login
npx supabase link --project-ref $projectRef
npx supabase db push

Write-Host "`nDeploying Edge Functions..." -ForegroundColor Yellow
npx supabase functions deploy submit-booking --no-verify-jwt
npx supabase functions deploy sheets-webhook --no-verify-jwt
npx supabase functions deploy admin-onboarding --no-verify-jwt
npx supabase functions deploy confirm-enquiry
npx supabase functions deploy update-enquiry-status
npx supabase functions deploy send-notification
npx supabase functions deploy sheets-sync

Write-Host "`nSetting Edge Function secrets..." -ForegroundColor Yellow
$secretArgs = @(
  "ALLOWED_ORIGINS=$siteUrl,http://localhost:5173",
  "ADMIN_ONBOARDING_SECRET=$onboardingSecret",
  "APPS_SCRIPT_WEBHOOK_SECRET=$webhookSecret",
  "OWNER_NOTIFICATION_EMAIL=$ownerEmail"
)
if (-not [string]::IsNullOrWhiteSpace($spreadsheetId)) {
  $secretArgs += "GOOGLE_SHEETS_SPREADSHEET_ID=$spreadsheetId"
}
if (-not [string]::IsNullOrWhiteSpace($firebaseProjectId)) {
  $secretArgs += "FIREBASE_PROJECT_ID=$firebaseProjectId"
}
if (-not [string]::IsNullOrWhiteSpace($appsScriptEmailUrl)) {
  $secretArgs += "APPS_SCRIPT_EMAIL_WEBHOOK_URL=$appsScriptEmailUrl"
}
if (-not [string]::IsNullOrWhiteSpace($firebaseJsonPath) -and (Test-Path $firebaseJsonPath)) {
  $fbRaw = (Get-Content -Raw $firebaseJsonPath) | ConvertFrom-Json | ConvertTo-Json -Compress
  $secretArgs += "FIREBASE_SERVICE_ACCOUNT_JSON=$fbRaw"
}
if (-not [string]::IsNullOrWhiteSpace($sheetsJsonPath) -and (Test-Path $sheetsJsonPath)) {
  $gsRaw = (Get-Content -Raw $sheetsJsonPath) | ConvertFrom-Json | ConvertTo-Json -Compress
  $secretArgs += "GOOGLE_SERVICE_ACCOUNT_JSON=$gsRaw"
}

npx supabase secrets set @secretArgs

if ($adminPasswordPlain.Length -ge 10) {
  Write-Host "`nCreating Nisha's initial OWNER account..." -ForegroundColor Yellow
  $body = @{
    email = $ownerEmail
    password = $adminPasswordPlain
    full_name = "Nisha Sharma"
  } | ConvertTo-Json

  Invoke-RestMethod -Method Post `
    -Uri "$supabaseUrl/functions/v1/admin-onboarding" `
    -Headers @{ "Content-Type"="application/json"; "X-Onboarding-Secret"=$onboardingSecret } `
    -Body $body
}

Write-Host "`n=== DONE! Add these Script Properties in Google Apps Script ===" -ForegroundColor Green
Write-Host "SUPABASE_URL         = $supabaseUrl"
Write-Host "SUPABASE_ANON_KEY    = $anonKey"
Write-Host "SUPABASE_WEBHOOK_URL = $supabaseUrl/functions/v1/sheets-webhook"
Write-Host "APPS_SCRIPT_SECRET   = $webhookSecret"
Write-Host "`nNext: Run .\scripts\build-apk.ps1 to build your connected Android APK!" -ForegroundColor Cyan
