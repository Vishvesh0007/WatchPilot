#!/usr/bin/env sh
# Fails the build if forbidden piracy-related patterns appear in source.
# Usage: sh scripts/legal-scan.sh
PATTERN='magnet:\?|\.torrent|torrent(ing)?[^a-z]|direct[-_ ]?download|download[-_ ]?link|gdrive[-_ ]?link|drive\.google\.com/uc|bypass[-_ ]?drm|hubcloud|gdflix|pixeldrain'
HITS=$(grep -RInE "$PATTERN" src prisma schemas 2>/dev/null | grep -v "legal-scan" )
if [ -n "$HITS" ]; then
  echo "LEGAL SCAN FAILED: forbidden pattern(s) found:"; echo "$HITS"; exit 1
fi
echo "Legal scan passed."
