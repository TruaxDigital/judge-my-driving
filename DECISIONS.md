# Decisions

Newest first. Each entry: date, decision, approved by, replaces.
Never delete an entry. Mark replaced ones "Superseded by [date]".
This file is public. Keep customer, prospect and sales details out of it.

Entries dated before 2026-12-31 were taken from an existing project file on 2026-12-30. Where the source doesn't name who approved it, the entry says so. Aaron confirms these by merging, or corrects them first.

## 2026-12-31 Extra Family vehicle costs $29 a year
- Decision: an extra vehicle on the Family plan is $29 a year. Every page, FAQ, script and support answer should say $29.
- Approved by: Aaron
- Source: Aaron, in the project thread, 2026-12-31
- Replaces: the $39 shown on sales pages

## 2026-10-20 Reviews and customer claims
- Decision: "Never fabricate reviews, quotes, customer counts, or testimonials."
- Approved by: not recorded in the source
- Source: content/voice-rules.md in the site repo. Written for site content; applied here because the app has public sales pages too.
- Replaces: none

## 2026-06-18 Checkout works without an account
- Decision: /checkout is public. It takes individual, family, starter-fleet or professional-fleet and goes straight to Stripe. Logged-out visitors on the app's pricing page also go straight to Stripe.
- Approved by: not recorded in the source
- Source: JMD-Checkout-Fix-Jun18.md, Part A
- Replaces: sign-in before payment

## 2026-06-18 Stripe products and prices stay as they are
- Decision: checkout work must not change "existing Stripe products and prices."
- Approved by: not recorded in the source
- Source: JMD-Checkout-Fix-Jun18.md, Part A
- Replaces: none

## 2026-06-11 Tracking never blocks a purchase
- Decision: "a tracking failure must NEVER fail the webhook. Log and continue."
- Approved by: not recorded in the source
- Source: JMD-Base44-Funnel-Prompts.md, Prompt 4. The date is when the file was last saved.
- Replaces: none

## 2026 (Brand Guide version 1.0) Positioning
- Decision: "JMD is not a GPS replacement. It is not a cheaper alternative to telematics. It is a distinct data layer that works as a standalone system or as a complement to existing fleet technology."
- Approved by: not recorded in the source
- Source: Judge My Driving Brand Guide.pdf
- Replaces: none

## Open conflicts

Two sources disagree. Nothing here is settled until Aaron picks one. Once picked, log it above and remove it here.

1. **Extra Starter Fleet vehicle price.** The pricing page says $89 a year. The checkout code uses one Stripe price for both Starter and Professional, which are shown at different prices.
2. **Fleet referral commission.** The published partner terms, the site and the code need to state one rule for a fleet that buys through a partner's link.
3. **Gold accent color.** The public sales pages use #ffd500. The legal pages, partner banners and some reports use #D4A017. Several emails use #FACC15.
