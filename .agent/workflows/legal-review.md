---
description: Review the change for legal and content-safety compliance
---

1. Run `sh scripts/legal-scan.sh`.
2. Search the diff for any new external link fields, URL inputs, embeds or image sources.
3. Confirm every watch link path goes through the ProviderDomain allowlist and BlockedDomain check.
4. Confirm user-generated text strips or rejects URLs.
5. Confirm no reference-site branding, copy or assets were added.
6. Report findings; block the change if any check fails.
