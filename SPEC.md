# Spec: Judge My Driving app

Status: DRAFT, written 2026-12-30 from the code. It describes how the app should work, not proof that every item passes today. Items marked [TODO] need Aaron's answer. This file is public.

## Goal
Let anyone on the road rate a driver in seconds by scanning a sticker, and give the sticker owner feedback they can act on.

[TODO: the number that shows it's working, such as scans per active sticker per month]

## Users and main flows
| User | Flow |
| --- | --- |
| Person on the road | Scans the QR code, opens /scan/[code], leaves a star rating and an optional comment. No account. |
| Buyer | Opens /checkout?plan=[plan], pays on Stripe, lands on /claim, creates an account with the same email, gets their stickers |
| Sticker owner | Picks a design, enters a shipping address, registers the sticker, reads feedback in the dashboard |
| Fleet admin | Manages drivers and vehicles, sees the leaderboard, logs corrective actions, downloads reports |
| Referral partner | Signs up, shares a referral code, tracks conversions and payouts in the partner portal |
| Admin | Manages users, sales, stickers, partners, payouts and refunds |

## Plans
| Plan | Price | Stickers | Plan type | Role |
| --- | --- | --- | --- | --- |
| individual | $49/yr | 1 | personal | user |
| family | $99/yr, extra vehicles $29/yr each | 3 | personal | user |
| starter_fleet | $999/yr | 10 | fleet | fleet_admin |
| professional_fleet | $1,999/yr | 25 | fleet | fleet_admin |
| enterprise | From $3,499/yr | 50+ | [TODO] | [TODO] |

Source: the Stripe webhook, the checkout functions and the pricing pages. Enterprise is sold by contact, not checkout, and an admin sets it up. The code uses both enterprise and enterprise_fleet as names.

## Rules this touches
- Settled decisions and open conflicts: DECISIONS.md
- Terms, privacy, liability and partner terms: the pages of those names in src/pages

## Acceptance criteria

Buying
1. Given a visitor with no account, when they open /checkout with a valid plan, then they reach Stripe Checkout for that plan without signing in.
2. Given a missing or unknown plan, when they open /checkout, then they are sent to /get-started#order.
3. Given utm or ref values on the checkout link, when the Stripe session is created, then those values are in its metadata.
4. Given a paid guest purchase of any plan, when the buyer creates an account with the same email, then they get the sticker count, plan type and role in the table above.
5. Given an account with a different email, when it opens /claim, then it cannot claim that purchase.
6. Given Stripe sends the same event twice, when the webhook runs, then no duplicate purchase or stickers are created.
7. Given a completed purchase, when tracking fails, then the purchase still completes.

Scanning and feedback
8. Given an active sticker, when anyone scans it, then the rating page opens without an account.
9. Given a deactivated sticker, when it's scanned, then the page says so and takes no rating.
10. Given a rating sent from the same connection for the same sticker within one hour, when a second one is sent, then it's refused with the wait time.
11. Given a comment with bullying, threats or hate, when it's sent, then it's rejected and not saved.
12. Given a borderline comment, when it's sent, then it's saved, marked for admin review and not emailed to the owner.
13. Given an accepted comment, when it's saved, then the owner gets an email and the sticker's average updates.
14. Given a preview rating, when it's sent, then nothing is saved and nobody is emailed.

Privacy and access
15. Given a signed-in owner, when they open any dashboard page, then they see only their own stickers and feedback.
16. Given any public page or public function, when it responds, then it returns only what that page needs to show.
17. Given feedback in the dashboard, when the owner reads it, then nothing identifies who left it.
18. Given an admin page or admin function, when a non-admin calls it, then it's refused.

Billing
19. Given a failed renewal payment, when Stripe reports it, then the account is marked past due, active stickers are deactivated and the owner is emailed.
20. Given a new subscription, when the buyer asks within 30 days, then an admin can refund it.

## State scenarios
- Reload during checkout does not charge twice
- Closing the tab after paying and coming back later still lets the buyer claim
- Reload on /claim after a successful claim does not create more stickers
- An older tab can't overwrite newer data
- Back button from Stripe returns to pricing with a working button

## Known gaps
- On 2026-12-31, src/lib/plans.js and src/components/partner/PartnerPitchScripts.jsx still show $39 for an extra Family vehicle. The settled price is $29. The amount charged is set in Stripe, so check it there too.

## Out of scope
- Marketing pages and the blog on judgemydriving.com (site repo)
- GPS tracking, video and speed monitoring
- [TODO: anything else Aaron wants ruled out]

## How to verify
- `npm test`, `npm run lint`, `npm run build`, and `npm run typecheck` (compare the error count with AGENTS.md)
- Stripe test mode purchase for each plan, through claim, checking stickers, plan type and role
- Scan a test sticker on a phone, rate it, and confirm the email and dashboard update
- Call each public function signed out and read what comes back
