#!/bin/bash
# Waits for an Atlassian API token on the clipboard, then logs in to Forge with it.
# The token is never printed. Usage: scripts/forge-login.sh you@example.com
set -euo pipefail

readonly EMAIL="${1:?Give your Atlassian email}"
readonly WAIT_SECONDS=300
readonly TOKEN_PATTERN='^ATATT[^[:space:]]{50,}$'
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"

echo "Now click Copy next to the token on the Atlassian page. Waiting..."
for ((i = 0; i < WAIT_SECONDS; i++)); do
  clip="$(pbpaste)"
  if [[ "$clip" =~ $TOKEN_PATTERN ]]; then
    echo "Token found. Logging in..."
    printf '%s' "$clip" | npx -y @forge/cli@16.2.0 login -u "$EMAIL" --read-token
    printf '' | pbcopy
    exit 0
  fi
  sleep 1
done
echo "No Atlassian token was copied. Run this again when you are ready." >&2
exit 1
