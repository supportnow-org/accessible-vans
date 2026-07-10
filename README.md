# SupportNow · Accessible Vans (Phase 1 prototype)

Landing page for **Accessible Vans**, the part of **SupportNow, the Official Family Support Platform** that helps families fundraise for wheelchair-accessible vans.

**Live:** https://supportnow-org.github.io/accessible-vans/ (repo: supportnow-org/accessible-vans, GH Pages from main)

## Pages
- `index.html`: landing page (why families need a van, "The invitation" reframing section, how fundraising works, van options with typical price ranges, makes & models with photos, costs & grants reality check, about SupportNow)

## Positioning
Fundraising here is framed as **inviting your community to be part of something transformational**, never as asking for help. People want to be part of something that matters. Keep this framing in all copy, CTAs, and the future intake flow.

## Notes
- Static prototype: HTML + Bootstrap 5.3 + DM Sans + Font Awesome, all via CDN. Open `index.html` directly or serve the folder (launch config `supportnow-van-fundraising`, port 5184).
- Reuses the SupportNow brand tokens and section patterns from `supportnow-family-advocacy`.
- Price ranges in the "Van options" section are approximate U.S. figures meant to help families set a fundraising goal. Verify before launch.
- Copy style: clear and direct, no em or en dashes (Morgan's rule for all copywriting).
- The hero fundraiser card photo is local (`family-van.jpg`). The remaining photos (why-section band, model cards) are hotlinked from Wikimedia Commons (CC BY-SA / public domain; credited in the footer), so they need an internet connection to load. Before production: self-host those too, and ideally replace them with licensed photography or manufacturer/converter press images (BraunAbility and VMI both have media kits).
- Makes & models facts to verify before launch: current conversion availability per model (especially Kia Carnival), the Pacifica plug-in hybrid limitation, and all price ranges.
- All "Start Your Fundraiser" CTAs point to `start-fundraiser.html`, which doesn't exist yet. Next step: build that intake/setup flow (mirror `family-intake.html` from the advocacy prototype).
