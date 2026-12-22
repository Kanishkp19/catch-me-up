#!/bin/bash
# One-time setup: registers the app with Atlassian, then creates a demo Jira site.
# Atlassian asks you to name a Developer Space and to accept its terms.
set -euo pipefail

export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
cd "$(dirname "$0")/../forge-app"

forge() { npx -y @forge/cli@16.2.0 "$@"; }

forge register "Catch Me Up"
forge site provision
echo "All done. Go back to Claude and say: done"
