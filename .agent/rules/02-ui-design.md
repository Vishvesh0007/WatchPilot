# UI and design rules (always on)

- Follow `docs/07-DESIGN-SYSTEM.md` ("Projection Booth"). Tokens only, no raw hex or arbitrary colors in components.
- MediaCard is structured: max 2 poster badges, max 2 availability chips, never codec/bitrate/file size or filename-style titles. Alt text `"{title} poster"`.
- Density modes Compact and Comfortable with documented column counts.
- Ads: only the two labeled slots; no overlays, sticky promos, interstitials, install prompts, ads styled as cards or buttons.
- Motion: respond to actions; one orchestrated load moment; no parallax; honor `prefers-reduced-motion`.
- Accessibility: WCAG 2.2 AA, visible focus ring, keyboard paths, real table for availability, touch targets >= 44px, `lang` on non-English text.
- Skeletons instead of layout jumps; loading, empty and error states for every async region.
