# RenTahanan — Client Interview Guide

> Purpose: replace the system's invented demo data and guessed workflows with real
> facts from Evelyn Lady's Dormitory. Each section maps questions to what they
> unblock in the build.
>
> Method tip: ask for **stories, not specs** — "walk me through the last time a
> boarder moved out" surfaces more truth than "what is your move-out policy?".
> Bring the demo on a laptop and let the client operate it while you watch silently.
>
> Artifacts to collect (photos/copies): the OR receipt book, the physical
> contract/registration form, one filled ledger page.

---

## 1. The Actual Inventory
*Unblocks: replaces all hardcoded demo data (rooms, beds, rates).*

- [ ] Walkthrough, room by room: real room names/numbers, bed counts, and bed labels
      (demo uses Q1/D1/S1 codes — theirs may differ, e.g. "Room 2 lower bunk").
- [ ] Current monthly rate per room type.
- [ ] Are there rate differences per occupant or season? (e.g., two friends sharing
      a double — does each pay less?)
- [ ] Migrate existing tenants at go-live, or start clean from a set date?
- [ ] If migrating: get the list of current occupants (name, room, bed, rate, deposit).

## 2. The Money Workflow
*Unblocks: BillingView correctness, payment rules, penalties.*

- [ ] What day of the month is rent due? Calendar-aligned (every 1st) or anchored to
      each tenant's check-in date? (Demo assumes monthly pages.)
- [ ] Are there late fees / penalties in practice? System currently flags OVERDUE but
      charges nothing. Flat or per-day penalty?
- [ ] What is included in the rent — water, electric, Wi-Fi? Or are utilities billed
      separately on top? (Changes the billing statement layout.)
- [ ] Ask to see the physical official-receipt (OR) book: how are ORs numbered
      (per-book prefix?), and what happens when a payment is voided or a wrong OR
      line is written? (System enforces strict OR uniqueness — real life needs
      corrections/voids.)
- [ ] Confirm the dorm really refuses partial rent payments — and what they do when
      a student is short ("bayad na next week" arrangements?).

## 3. Move-Out Reality
*Unblocks: move-out tab, deposit reconciliation rules.*

- [ ] Deposit policy in practice: is the 1-month deposit ever partially withheld
      (damages, unpaid utilities, dirty room)? Who decides — Evelyn?
      (System currently always refunds in full on a clean exit.)
- [ ] Notice period: do boarders give a month's notice, or just leave after finals?
      Any exit paperwork today?
- [ ] When someone leaves mid-month: refund, or month charged in full?
- [ ] When someone leaves owing money: what do they actually do today — chase, small
      claims, write off?

## 4. The Paper Contract
*Unblocks: the digital contract form (deferred feature — this is its source document).*

- [ ] Get a copy of the actual contract/registration form. It becomes the digital
      contract: exact fields, clauses, signature spots.
- [ ] Who signs — tenant only, or also owner/caretaker?
- [ ] When is it signed — at check-in with cash?

## 5. Who Uses It and On What
*Unblocks: deployment, offline needs, account setup.*

- [ ] Who holds the device? Caretaker's phone — Android or iOS? Always online?
      (Offline-ability is a big design fork — Supabase needs internet.)
- [ ] Will the Owner (Evelyn) use the system herself, or only want printed/summarized
      reports?
- [ ] One shared device, or caretaker and owner each with their own login?

## 6. Reports
*Unblocks: AdminView value — mirror their vocabulary in the UI.*

- [ ] "What do you want to see at the end of every month?" — collect the exact
      numbers Evelyn asks for today (collected this month? who owes? occupancy %?).
- [ ] Any filing requirements (landlord association, tax) that need an export format?

## 7. Validate Our UX Bets
*Let them do these tasks themselves on the demo while you watch — don't lead.*

- [ ] Record a payment with an OR number
- [ ] Assign a boarder to a bed (with contract)
- [ ] Move someone out
- [ ] Find "who hasn't paid this month"

After each task, ask: *"What would you rename this?"* — their vocabulary for tabs
beats ours. Watch for hesitations; they validate (or kill) these built-in guesses:

- Swipe left/right + page dots for paging (vs Prev/Next buttons)
- Cards as the default view (vs Table/Grid)
- Month switcher as a native dropdown, defaulting to the newest month
- Notification panel: popover on desktop / top sheet on mobile
- Two-step "are you sure" confirmation on move-out

## 8. Preferences & Fears

- [ ] Language: pure English labels, or Taglish ("Bayad", "Uwian")?
- [ ] What mistake are they most afraid of making? (Their answer tells you where to
      put extra confirmation layers.)
- [ ] Branding: existing colors/logo for the dorm?
