# SupportNow · Accessible Vans (Phase 1 prototype)

Landing page for **Accessible Vans**, the part of **SupportNow, the Official Family Support Platform** that helps families fundraise for wheelchair-accessible vans.

**Live:** https://supportnow-org.github.io/accessible-vans/ (repo: supportnow-org/accessible-vans, GH Pages from main)

## Pages
- `index.html`: landing page (why families need a van, "The invitation" reframing section, how fundraising works, van options with typical price ranges, makes & models with photos, costs & grants reality check, about SupportNow)
- `find-your-van.html`: the questionnaire and lead magnet. Six steps of needs-based questions, then contact capture (second to last, with a subtle skip), then the plan.

## Find your van (the questionnaire)

Files: `find-your-van.html`, `find-your-van.css`, `find-your-van.js` (wizard, results, Formspree), `van-engine.js` (all the logic).

The questionnaire never asks a family to pick an option. It asks about the rider, the chair, transfers, seating, where they park, what they drive on, and what they can put in. It then tells them which setup fits and why.

**It is a rules engine, not a model.** `van-engine.js` holds pure data and pure functions: no DOM, no network, no randomness. The same answers always produce the same plan. The order is:

1. **Gates** rule a setup out on physical constraints only, never preference. A rider over 62 inches seated does not fit a converted minivan. A rear-entry van has no path to the driver position.
2. **Scoring rules** add or subtract points, and each one carries the exact sentence the family reads back on the results page.
3. **Ranking**: highest surviving score wins, ties break toward the cheaper setup (`TIE_ORDER`).
4. **Path**: new, used, convert the van you own, or equipment only.
5. **Money**: cost range by setup and path, plus add-ons, minus what the family can put in, equals the goal.

If every setup gets ruled out, the softest gate (`soft: true`) is relaxed in a fixed order and the tradeoff is shown to the family. The results page has a "Show exactly how this was decided" panel listing every rule that fired, every score, and every answer.

Three money outcomes, because some families do not need a fundraiser: `raise` (normal), `cushion` (their contribution covers the low end), `covered` (it covers the whole range, so the page says so and points at 1-on-1 help instead of a fundraiser).

### Before launch
- **Set the Formspree endpoint.** `FORMSPREE_ENDPOINT` at the top of `find-your-van.js` is `YOUR_FORM_ID`. Until it is set, submissions log to the console and the rest of the page works normally. `SEND_ANONYMOUS` (also at the top) controls whether a skipped contact step still posts the answers with no identifying fields. It is currently `true`.
- **Verify every price in `COSTS` and every add-on in `buildBudget`.** They are approximate U.S. figures chosen to line up with the ranges in `index.html`. If those change, change both.
- **Verify the funding programs in `FUNDING`**, especially the VA form number, the manufacturer rebate amounts, and the state waiver language.
- The results CTA links to `start-fundraiser.html?goal=&setup=&path=`, which does not exist yet. When it does, read those params to prefill the goal.

## Positioning
Fundraising here is framed as **inviting your community to be part of something transformational**, never as asking for help. People want to be part of something that matters. Keep this framing in all copy, CTAs, and the future intake flow.

## Notes
- Static prototype: HTML + Bootstrap 5.3 + DM Sans + Font Awesome, all via CDN. Open `index.html` directly or serve the folder (launch config `supportnow-van-fundraising`, port 5184).
- Reuses the SupportNow brand tokens and section patterns from `supportnow-family-advocacy`.
- Price ranges in the "Van options" section are approximate U.S. figures meant to help families set a fundraising goal. Verify before launch.
- Copy style: clear and direct, no em or en dashes (Morgan's rule for all copywriting).
- The hero fundraiser card photo is local (`family-van.jpg`). The remaining photos (why-section band, model cards) are hotlinked from Wikimedia Commons (CC BY-SA / public domain; credited in the footer), so they need an internet connection to load. Before production: self-host those too, and ideally replace them with licensed photography or manufacturer/converter press images (BraunAbility and VMI both have media kits).
- Makes & models facts to verify before launch: current conversion availability per model (especially Kia Carnival), the Pacifica plug-in hybrid limitation, and all price ranges.
- All "Start Your Fundraiser" CTAs point to `start-fundraiser.html`, which doesn't exist yet. Next step: build that intake/setup flow (mirror `family-intake.html` from the advocacy prototype) and have it read the `goal`, `setup`, and `path` params the questionnaire passes.
