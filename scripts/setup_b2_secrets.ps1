<#
.SYNOPSIS
    Setup Backblaze B2 Secrets for Cloudflare Workers - CTU Integrated Operations Management System

.DESCRIPTION
    Configures B2 secrets for two buckets:
    Bucket 1: cloudflare-inventory (Inventory, HSSE, Request Barang)
    Bucket 2: cloudflare-ctu-pctgl (Operation CTU, Utilisasi PCTGL, SOP CTU)

.NOTES
    Run this script in PowerShell as Administrator
    Make sure you're logged in: wrangler login
#>

Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host "Setting up B2 Secrets for Cloudflare Workers..." -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host ""

# Bucket 1: cloudflare-inventory
Write-Host "Setting Bucket 1: cloudflare-inventory (Inventory, HSSE, Request Barang)" -ForegroundColor Green
Write-Host "  Key ID: 005844e175fd5330000000001" -ForegroundColor Gray
Write-Host ""

wrangler secret put B2_APPLICATION_KEY_ID_1 <<< "005844e175fd5330000000001"
wrangler secret put B2_APPLICATION_KEY_1 <<< "K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ"

$B2_BUCKET_ID_1 = Read-Host "Enter Bucket 1 ID (from Backblaze Dashboard > Buckets > cloudflare-inventory > Bucket ID)"
wrangler secret put B2_BUCKET_ID_1 <<< $B2_BUCKET_ID_1

$B2_BUCKET_NAME_1 = Read-Host "Enter Bucket 1 Name (should be: cloudflare-inventory)"
wrangler secret put B2_BUCKET_NAME_1 <<< $B2_BUCKET_NAME_1

Write-Host ""

# Bucket 2: cloudflare-ctu-pctgl
Write-Host "Setting Bucket 2: cloudflare-ctu-pctgl (Operation CTU, Utilisasi PCTGL, SOP CTU)" -ForegroundColor Green
Write-Host "  Key ID: 003c911c542db4a0000000003" -ForegroundColor Gray
Write-Host ""

wrangler secret put B2_APPLICATION_KEY_ID_2 <<< "003c911c542db4a0000000003"
wrangler secret put B2_APPLICATION_KEY_2 <<< "K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o"

$B2_BUCKET_ID_2 = Read-Host "Enter Bucket 2 ID (from Backblaze Dashboard > Buckets > cloudflare-ctu-pctgl > Bucket ID)"
wrangler secret put B2_BUCKET_ID_2 <<< $B2_BUCKET_ID_2

$B2_BUCKET_NAME_2 = Read-Host "Enter Bucket 2 Name (should be: cloudflare-ctu-pctgl)"
wrangler secret put B2_BUCKET_NAME_2 <<< $B2_BUCKET_NAME_2

Write-Host ""

# B2 Endpoint
Write-Host "Setting B2 Endpoint" -ForegroundColor Green
Write-Host "Common endpoints:" -ForegroundColor Gray
Write-Host "  US West: https://s3.us-west-004.backblazeb2.com" -ForegroundColor Gray
Write-Host "  US East: https://s3.us-east-005.backblazeb2.com" -ForegroundColor Gray
Write-Host "  EU Central: https://s3.eu-central-003.backblazeb2.com" -ForegroundColor Gray
Write-Host ""

$B2_ENDPOINT = Read-Host "Enter B2 Endpoint (default: https://s3.us-west-004.backblazeb2.com)"
if (-not $B2_ENDPOINT) { $B2_ENDPOINT = "https://s3.us-west-004.backblazeb2.com" }
wrangler secret put B2_ENDPOINT <<< $B2_ENDPOINT

Write-Host ""
Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host "B2 Secrets Setup Complete!" -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Configured buckets:" -ForegroundColor Yellow
Write-Host "  Bucket 1: cloudflare-inventory" -ForegroundColor White
Write-Host "    Categories: Inventory, HSSE, Request Barang" -ForegroundColor White
Write-Host "    Key ID: 005844e175fd5330000000001" -ForegroundColor Gray
Write-Host ""
Write-Host "  Bucket 2: cloudflare-ctu-pctgl" -ForegroundColor White
Write-Host "    Categories: Operation CTU, Utilisasi PCTGL, SOP CTU" -ForegroundColor White
Write-Host "    Key ID: 003c911c542db4a0000000003" -ForegroundColor Gray
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Run: npm run db:migrate"
Write-Host "  2. Run: npm run deploy"
Write-Host "  3. Run: npm run deploy:pages"
Write-Host ""
Write-Host "Verify secrets:"
Write-Host "  wrangler secret list"
Write-Host ""