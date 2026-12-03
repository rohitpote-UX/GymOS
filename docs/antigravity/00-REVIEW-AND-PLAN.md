# Gym Business OS: full review and plan

Reviewed 1 Dec 2026, commit 741ab3a plus 36 uncommitted frontend files. This file is for you. Antigravity does not need it.

## Verdict

The app already has more features than most gyms will ever use. It does not need more modules. It needs three things, in this order:

1. **Trust.** Money, roles and dates must be right. Today they are not, so do not put a paying gym on it before Phases 00 to 04.
2. **Speed at the counter.** One flow to take money, one tap to check in, one list of what to do today.
3. **Reach.** Members cannot log in at all today, and owners cannot import their old register.

## What I checked and how

| Check | Result |
|---|---|
| Backend tests | 128 passed, 675 assertions (README says 48) |
| Frontend build | Passes. One 1,707 KB file (361 KB gzip) |
| Temporary exploit tests | Ran and deleted. Results below marked **Proven** |
| Live app as owner, 375px and desktop, Marathi, light and dark | Dashboard, Members, Udhar, Attendance, Workouts, Settings, Member portal. Run on a copy of your database |
| Code reading | Auth, tenancy, finance, check-in, WhatsApp, billing, cash, scheduler, offline, navigation |
| Not checked | Clicking through as front desk, trainer, member or super admin; POS, purchase and admin screens; MySQL; Docker; real Razorpay, WhatsApp or Gemini; iPhone; speed with thousands of members |

## Problems that block launch

| # | Problem | Evidence | Phase |
|---|---|---|---|
| 1 | Front desk can make themselves the owner, reset the owner's password, change settings | Proven | 01 |
| 2 | A member login can read all members, payments, staff, reports, and edit any member | Proven | 01 |
| 3 | Anyone in a gym can get a free year of your SaaS plan. The open webhook works too | Proven | 02 |
| 4 | Free visitor pass and "paid" dues with an invented payment id | Proven | 02 |
| 5 | The nightly jobs do nothing: memberships never expire, no reminders are built | Proven | 03 |
| 6 | Members are refused on their last valid day | Proven | 03 |
| 7 | The public QR page reveals a member's name for input like "abc" or "7" | Proven | 03 |
| 8 | Times are in UTC. Before 5:30 am in India, entries fall on yesterday | Read in code | 03 |
| 9 | Staff can give almost 100% discount; 10x overpayment is accepted | Proven | 04 |
| 10 | Double tap makes two memberships; same request twice gives an error | Proven | 04 |
| 11 | Cash closing misses shop sales and visitor cash. Code also adds refunds instead of subtracting | Proven / read | 04 |
| 12 | Two different dues totals at once: ₹20,366.56 and ₹13,000 | Seen live | 04 |
| 13 | Members have no way to get a login | Read in code | 11 |
| 14 | WhatsApp shows "sent" when nothing was sent | Read in code | 12 |
| 15 | Login page is prefilled and shows Super Admin demo login | Seen live | 11 |

**GST:** the app stores 18% by default. Commercial tax sites say gym services moved to 5% without input credit on 22 Sep 2025 ([gyms24](https://www.gyms24.in/blog/gst-on-gym-membership-5-percent-no-itc), [taxclue](https://taxclue.in/guide/gst-on-gym), though [busy.in](https://busy.in/gst-rates/gym/) is titled 18%). I did not see the official notification. Ask a CA. Phase 04 removes the fixed rate.

## Point of view of each person

**Owner.** Wants four answers on the phone: how much came in, who has not paid, who is leaving, is staff honest. Gets 28 pages and repeated buttons; numbers disagree. Fix: Today screen, close-day summary on WhatsApp, per-staff cash, undo with trail.

**Manager.** Needs follow-up that does not depend on memory. Fix: nightly worklist, reminder run, discount limits enforced on the server.

**Front desk.** Repeats the same 3 jobs all day. Fee can be taken in 4 places, scanning needs a USB machine. Fix: one counter flow, phone camera, big result screen.

**Trainer.** Builds each plan by hand. Fix: pick goal, level, assign to one or many; list of absent and no-plan members.

**Member.** Good portal nobody can enter. Fix: WhatsApp link + PIN, today's workout, rotating QR pass, dues by UPI, streak, invite a friend.

**Person with little schooling.** Meets mixed English/Marathi, English digits beside Devanagari digits, 8 to 11px text, words like "ledger" and "athlete". Fix: icon + one word, Latin digits, 13px minimum, read-aloud help, contact picker, voice search.

## How it makes the owner more money

| Feature | Why it pays |
|---|---|
| Reminder run in 3 minutes, no API cost | Renewals and dues followed up daily |
| UPI QR with exact amount | Faster, no gateway fee, fewer wrong amounts |
| Promise date on part payment | Udhar gets a date and a follow-up |
| Absent 7 days list | Call before they quit |
| Win-back 3/7/15 days after expiry | Old members cost nothing to find |
| Referral link in member app | New enquiries tagged with who sent them |
| Discount limits, cash by staff, undo trail | Stops leakage |
| Import of old register | Gym is live in an hour, not weeks |

UPI here is staff-confirmed, not bank-verified. That is the trade-off for zero fee; the screen says so.

## Keeping it light

- Every feature stays. **Simple Mode** (default) shows 5 items; the rest sits under More or search.
- One file per page part, pages loaded when opened, one language loaded, no chart library, no SDKs.
- No native app: installable PWA.
- Deliberately not now: biometric machines, class booking, native apps, AI plans. Ask 10 gyms first.

## UI direction: "Akhada"

Award juries reward one strong idea done precisely. For a counter tool that idea must not slow anyone down, so the showpiece is restraint plus one memorable moment.

- Chalk background, ink text, red earth for the one main action, green for money received, amber for due. No gradients or glass.
- One typeface for all three scripts (Anek Devanagari, made in India).
- Signature: the Hisaab strip, today's money in huge numerals over a chalk line.
- One animation people remember: the chalk tick and rolling number after money or check-in.
- A marketing website is the right place for an Awwwards entry; the app should win on clarity. Say if you want that as a separate project.

## Phases

| Phase | What you get | Risk if skipped |
|---|---|---|
| 00 | Your current work saved, regressions fixed | Later phases conflict |
| 01 | Server-side roles | Staff can take over the gym |
| 02 | Real or disabled online payments | Free plans and passes |
| 03 | Correct dates, automation, safe QR | Wrong refusals, no reminders |
| 04A, 04B | One money engine (two chats): sales and numbering, then dues, cash and GST | Wrong totals |
| 05 | Fast load, offline shell, toasts, i18n script | Slow on cheap phones |
| 06 | Design system | Pages redesigned twice |
| 07 | Simple Mode, Today | Still confusing |
| 08 | Members | |
| 09 | Counter, UPI QR, receipts | Biggest time saver |
| 10 | Camera scan, kiosk, staff attendance | |
| 11 | Member login and app | Portal unused |
| 12 | Reminders | Biggest profit feature |
| 13 | Money pages | |
| 14 | Trainer, workouts, diets | |
| 15 | Shop, enquiries, settings, admin | |
| 16 | Import, onboarding, help, language sweep | Slow sign-up |
| 17 | Deployment and final QA | Cannot go live safely |

**First launch to one friendly gym:** 00 to 07, then 08, 09, 11 and 16 step 1, then 17.

## How to run it

1. New Antigravity chat for every phase. Paste the whole phase file. Nothing else.
2. Run strictly in order, one at a time. They share `routes/api.php`, `App.tsx` and the locale files.
3. When it stops: run the tests and build yourself, click the "Done when" list, read its PROGRESS.md entry.
4. Merge to main, then start the next. If it fails, ask it in the same chat to fix only the failing item.
5. Phases 04, 11 and 15 are the largest. If the context fills up, commit, open a new chat, paste the same prompt and add "Steps 1-N are done, see PROGRESS.md; continue".
6. Do not edit old phase files. New ideas go in a new one.

Only you can do: Razorpay keys and a real test payment, domain and SSL, WhatsApp template approval, CA advice on GST, native-speaker review of Hindi and Marathi, privacy policy, testing on two real cheap phones.
