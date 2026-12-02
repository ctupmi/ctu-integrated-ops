#!/bin/bash
# ============================================================================
# CTU Integrated Operations Management System
# Setup Backblaze B2 Secrets for Cloudflare Workers
# ============================================================================
#
# Run this script to configure B2 secrets in Cloudflare Workers
# Make sure you're logged in: wrangler login
#
# Bucket 1: cloudflare-inventory
#   Categories: Inventory, HSSE, Request Barang
#   keyID: 005844e175fd5330000000001
#   applicationKey: K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ
#
# Bucket 2: cloudflare-ctu-pctgl
#   Categories: Operation CTU, Utilisasi PCTGL, SOP CTU
#   keyID: 003c911c542db4a0000000003
#   applicationKey: K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o
#
# ============================================================================

echo "Setting up B2 Secrets for Cloudflare Workers..."
echo ""

# Bucket 1: cloudflare-inventory
echo "Setting Bucket 1: cloudflare-inventory (Inventory, HSSE, Request Barang)"
wrangler secret put B2_APPLICATION_KEY_ID_1 <<< "005844e175fd5330000000001"
wrangler secret put B2_APPLICATION_KEY_1 <<< "K005JgpISvQ22GcL0iQ+tlQdDMYaZEQ"

echo "Enter Bucket 1 ID (from Backblaze Dashboard > Buckets > cloudflare-inventory > Bucket ID):"
read B2_BUCKET_ID_1
wrangler secret put B2_BUCKET_ID_1 <<< "$B2_BUCKET_ID_1"

echo "Enter Bucket 1 Name (should be: cloudflare-inventory):"
read B2_BUCKET_NAME_1
wrangler secret put B2_BUCKET_NAME_1 <<< "$B2_BUCKET_NAME_1"

echo ""

# Bucket 2: cloudflare-ctu-pctgl
echo "Setting Bucket 2: cloudflare-ctu-pctgl (Operation CTU, Utilisasi PCTGL, SOP CTU)"
wrangler secret put B2_APPLICATION_KEY_ID_2 <<< "003c911c542db4a0000000003"
wrangler secret put B2_APPLICATION_KEY_2 <<< "K003pAlTjtjpDHQ8vBgi1jj3jbJ2+2o"

echo "Enter Bucket 2 ID (from Backblaze Dashboard > Buckets > cloudflare-ctu-pctgl > Bucket ID):"
read B2_BUCKET_ID_2
wrangler secret put B2_BUCKET_ID_2 <<< "$B2_BUCKET_ID_2"

echo "Enter Bucket 2 Name (should be: cloudflare-ctu-pctgl):"
read B2_BUCKET_NAME_2
wrangler secret put B2_BUCKET_NAME_2 <<< "$B2_BUCKET_NAME_2"

echo ""

# B2 Endpoint (region-specific)
echo "Setting B2 Endpoint"
echo "Common endpoints:"
echo "  US West: https://s3.us-west-004.backblazeb2.com"
echo "  US East: https://s3.us-east-005.backblazeb2.com"
echo "  EU Central: https://s3.eu-central-003.backblazeb2.com"
echo ""
echo "Enter B2 Endpoint (default: https://s3.us-west-004.backblazeb2.com):"
read B2_ENDPOINT
B2_ENDPOINT=${B2_ENDPOINT:-https://s3.us-west-004.backblazeb2.com}
wrangler secret put B2_ENDPOINT <<< "$B2_ENDPOINT"

echo ""
echo "============================================================================"
echo "B2 Secrets Setup Complete!"
echo "============================================================================"
echo ""
echo "Configured buckets:"
echo "  Bucket 1: cloudflare-inventory"
echo "    - Categories: Inventory, HSSE, Request Barang"
echo "    - Key ID: 005844e175fd5330000000001"
echo ""
echo "  Bucket 2: cloudflare-ctu-pctgl"
echo "    - Categories: Operation CTU, Utilisasi PCTGL, SOP CTU"
echo "    - Key ID: 003c911c542db4a0000000003"
echo ""
echo "Next steps:"
echo "  1. Run: npm run db:migrate"
echo "  2. Run: npm run deploy"
echo "  3. Run: npm run deploy:pages"
echo ""
echo "Verify secrets:"
echo "  wrangler secret list"
echo ""