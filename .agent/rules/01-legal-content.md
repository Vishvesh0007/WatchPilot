# Legal content rules (always on)

## WatchPilot Distribution Policy

Permitted functionality:
- Administrators can enter external movie download URLs (`downloadLink`) and `.torrent` URLs or magnet links (`torrentLink`) for movies.
- Users can access the available links from the relevant movie details page.
- Links must represent distribution that is authorized by the copyright holder, licensed distributor, public-domain status, or applicable open licence.

Prohibited everywhere (code, copy, seed data, admin fields, tests except negative tests):
- unauthorized distribution of copyrighted movies
- piracy websites, unauthorized torrent sources, and known blocked file-host domains (`BlockedDomain`)
- DRM bypass or circumvention
- unauthorized video streams, embeds, or proxying
- hosting copyrighted movie files without distribution rights
- providing methods to bypass legitimate streaming-provider restrictions
- scraping or linking to pirate sites; copying reference-site names, logos, artwork or copy

Allowed streaming watch destinations: verified HTTPS pages whose domain is in `ProviderDomain`, shown with region and last-checked time. Banner links may go elsewhere but never to blocked/piracy/unauthorized file-host domains (`BlockedDomain`) and use `rel="noopener noreferrer sponsored"`.

User-generated text (reviews, suggestions, collections): URLs are rejected or stripped.

Run `sh scripts/legal-scan.sh` before every commit. If a request seems to need a prohibited feature (such as unauthorized distribution, piracy links, DRM bypass, or unauthorized streaming), stop and flag it.
