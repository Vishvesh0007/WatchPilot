# Legal content rules (always on)

Forbidden everywhere (code, copy, seed data, admin fields, tests except negative tests):
- download links, direct-download or file-host links, torrents, magnet links
- unauthorized streams or embeds, video proxying, DRM bypass
- scraping or linking to pirate sites; copying reference-site names, logos, artwork or copy

Allowed watch destinations: verified HTTPS pages whose domain is in `ProviderDomain`, shown with region and last-checked time. Banner links may go elsewhere but never to download/file-host domains (`BlockedDomain`) and use `rel="noopener noreferrer sponsored"`.

User-generated text (reviews, suggestions, collections): URLs are rejected or stripped.

Run `sh scripts/legal-scan.sh` before every commit. If a request seems to need a forbidden feature, stop and flag it.
