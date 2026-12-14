#!/usr/bin/env bash
set -euo pipefail
python -m pip install playwright==1.58.0
# Hosted Ubuntu normally has the required browser libraries. Download first,
# then prove that the browser can launch. Only install OS dependencies if needed.
python -m playwright install chromium
probe() {
  python - <<'PY'
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.goto("data:text/html,<title>Chromium ready</title>")
    assert page.title() == "Chromium ready"
    browser.close()
PY
}
if ! probe; then
  python -m playwright install-deps chromium
  probe
fi
