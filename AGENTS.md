# Judge My Driving: app

The app at app.judgemydriving.com. Drivers, families and fleets buy a QR-coded bumper sticker, the public scans it to rate the driver, and the owner sees the feedback in a dashboard.

The marketing site (judgemydriving.com) lives in a separate private repo, TruaxDigital/judgemydriving.

## This repo is public
Anyone can read every file, branch, commit message and pull request here. Never put customer, prospect, sales or partner data in any of them. Report a security problem to Aaron privately, not in an issue or pull request.

Pages and emails load logos from this repo's main branch through raw.githubusercontent.com and cdn.jsdelivr.net. Don't move or rename the logo SVGs in the root folder, and don't make the repo private, until those links are replaced.

## Source of truth
SPEC.md decides what to build. DECISIONS.md decides what's settled.
This file decides how to work. If anything else disagrees, these three win.
Protected files (never edit; propose changes in chat): see .claude/protected-files.txt.

## Stack
- Base44 app: Vite, React 18, JavaScript (JSX), Tailwind, shadcn/ui. The repo syncs both ways with the Base44 builder.
- base44/entities holds data models and access rules. base44/functions holds backend code (Deno). base44/workflows holds scheduled jobs. base44/agents holds the AI agents.
- Stripe takes payment, Printful prints stickers, HubSpot holds contacts and deals, Meta receives purchase events.

## Run and test
- Install: `npm ci`
- Test: `npm test` (30 tests, all passing on 2026-12-31). They run the backend functions against fakes in tests/fakes.js, not real Stripe or Base44.
- Lint: `npm run lint` (clean on 2026-12-31; keep it clean)
- Typecheck: `npm run typecheck` (955 existing errors on 2026-12-31; don't add new ones)
- Build: `npm run build` (passes)
- Run locally: `npm run dev`. Needs VITE_BASE44_APP_ID and VITE_BASE44_APP_BASE_URL in .env.local.
- GitHub runs install, lint, test and build on every pull request and every push to main (the "Check" workflow).
- End-to-end: [TODO]

## How to work
- Read SPEC.md and DECISIONS.md before any task.
- One task per chat. Plan first; edit only after approval.
- Never invent requirements, questions, rules or data. If something is missing, ask.
- If a settled decision looks wrong, say so and stop. Don't work around it.
- Add to DECISIONS.md only when the owner states a decision. Mark replaced entries "Superseded by [date]". Never delete them.
- Plan names, sticker counts and roles are repeated in several functions. When one changes, check createCheckoutSession, createGuestCheckoutSession, stripeWebhook, claimPurchase, src/lib/plans.js and the pricing components together.
- Prices also appear on the marketing site and in base44/agents. When a price changes, search both repos for the old number.
- Any new entity needs access rules (rls). Any new function that reads or changes private data needs a sign-in and role check.

## Customer-facing copy
- Direct and plainspoken. No em dashes, no ellipses, no emojis.
- Every number, review, quote and customer claim needs a real source.

## Done means
- Every SPEC.md acceptance criterion the change touches passes, with evidence shown.
- The reviewer agent reports pass.
- Tests, lint and build pass. Typecheck shows no new errors.
- Checkout changes are tested end to end in Stripe test mode, for each plan they touch.
- Changed screens checked at phone and desktop width, after a reload, in a second tab and with the back button.

## Git
- Never commit or push to main. One branch per task, named [area]/[short-task].
- Open a pull request. Aaron approves. Aaron merges. Agents never merge.
- Merging syncs to the Base44 builder. The README says the app goes live when someone clicks Publish in Base44. Treat backend changes as sensitive from the moment they merge.
- Small commits. Messages say what changed and why.
- Never commit secrets. Keys live in Base44 secrets.

## Skills (Claude only)
Load each one first, if available, when the task involves:

| Task | Skill |
| --- | --- |
| Entities, functions, agents, workflows | base44:base44-cli |
| Calls to Base44 from the app or a function | base44:base44-sdk |
| A production error | base44:base44-troubleshooter |
| HTML, CSS or client-side code | modern-web-guidance |
| Screen layout or visual design | frontend-design or ui-ux-pro-max |
| Charts or dashboards | dataviz |
| Customer-facing copy | marketing-craft:content-writing, then marketing-craft:no-ai-slop last |

Skills are Claude-only. Codex follows the written rules in this file.

## Never
- Never fabricate reviews, quotes, customer counts, or testimonials.
- Never change live Stripe products or prices without Aaron's approval.
- Never present the product as GPS tracking, a dash cam or cheaper telematics.
- Never identify the person who left feedback to the sticker owner.
