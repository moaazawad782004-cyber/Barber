# Multi-salon barbershop booking platform: FINAL spec v3 (Firebase Spark plan only, no Blaze)

This replaces v1 and v2. Upgrade the existing single-shop app in this repo (index.html, app.js, customer.js, admin.js, common.js, fb.js, settings.js, firestore.rules, sw.js, manifest.json; Firebase project `barber-d683d`) into a multi-salon marketplace for **men's barbershops across all of Egypt**, then ship it as native Android and iOS apps. Keep every existing feature (booking, slots, closures, no-show release, cashier, customer stats, per-barber hours/days off/services, hidden prices). The owner develops from a phone, so every guide must be copy-paste friendly and Codespaces/CI based.

## 0. HARD CONSTRAINT: Spark (free) plan only
- **No Cloud Functions, no scheduled jobs, no Cloud Storage (new buckets need Blaze), no FCM sending.** Everything runs in the client plus Firestore security rules. Firestore, Auth, Hosting (and local emulators) are allowed.
- Be honest in the docs about what this means:
  - Security is enforced by **Firestore rules only**. Rules have no loops and a limited number of `get/exists` calls (10 per single-document request, 20 per batch), so some abuse can be limited but not fully prevented (e.g., a signed-in malicious user trying to block slots). Mitigate with per-customer active-booking limits, per-salon no-show blocks, audit fields (uid, createdAt), owner/admin tools to cancel and ban a uid.
  - **No background push.** Alerts are: in-app realtime message "تم حجز موعد" while the app is open, local notifications while the app is alive, WhatsApp prefilled links, and "Add to calendar".
  - **Spark quotas** (verify current numbers): about 50K reads/day, 20K writes/day, 20K deletes/day, 1 GiB storage. The product launches nationwide, so reads must be minimized (see section 7). When the daily quota is exceeded the app fails until reset; show a friendly Arabic/English message.
- Put all backend calls behind a small service layer (`BookingService`, `SalonService`, `ReviewService`, ...) so a later upgrade to Cloud Functions needs no UI rewrite. Document that upgrade path.

## 1. Accounts and roles
- Login: **Google only** (Google verifies the email). On iOS also add **Sign in with Apple** (Apple requires an equivalent option when third-party login is offered; verify the current guideline). Native apps use a native Google sign-in plugin (popup auth is unreliable in webviews).
- After the first login the **guide assistant** (section 9) asks: **زبون (customer)** or **صالون (salon)**.
- Roles: `customer`, `owner`, `staff`, `platformAdmin` (the app owner; emails in a config list checked in rules; panel lives inside the same app, visible only to them).
- Customer profile: name and phone **entered once and saved in the account**.
- Salon owner: creates **one** salon per account (no branches). The salon phone must be **unique across salons** (create-only lock doc `salonPhones/{normalizedPhone}` written in the same batch as the salon; this limits abuse of the free trial, it cannot prove phone ownership; platform admin can resolve conflicts). Owner may toggle **"I also work as a barber"** (then they appear as a staff entry with their own schedule).
- Staff: the owner adds them by **Google email** (`staffInvites/{emailLower}` -> `{salonId,name}`). When that person signs in and picks "صالون", their email matches the invite and they join that salon as staff automatically (rule-checked batch: create staff doc, set role, delete invite). A staff member belongs to exactly **one** salon.

## 2. Permissions matrix (enforce in rules, not only UI)
- **Staff** sees only their own appointments and their own revenue; can mark arrival/collect cash for their bookings; can request leave. Cannot see the owner page, other staff, other staff's revenue, reports, settings, or customers of other staff.
- **Owner** sees everything in their salon: all bookings, staff, revenue (cash only), customers, reviews; sets salon settings, hours and days off for staff (only the owner sets staff hours/days off); approves/rejects leave requests; replies to reviews and reports abusive ones.
- **Customer** sees salons, their own bookings across salons, their reviews and favorites.
- **platformAdmin** sees all salons, can suspend/remove any salon at any time, delete reviews, and manage subscriptions.
- No cross-salon access for owners or staff. Write rules tests for every role including attack attempts.

## 3. Salon setup (all editable by the owner, per salon)
- Profile: name, phone/WhatsApp, address, governorate, city/area. **No photos in v1** (add later when storage is possible); leave a clean hook.
- Location: both **"use my current location"** (GPS while at the shop) and **typed address -> coordinates** (free OpenStreetMap Nominatim: call only on explicit user action, respect the usage policy, cache results, show attribution; if unacceptable, fall back to GPS-only and tell me). Optional map pin adjust.
- Services (name, price, duration, per-service show-price flag; hidden price still counted internally), **which services each barber offers**.
- **Booking time unit per salon** (15 / 30 / other), days ahead, **cancellation deadline (hours)**, **late grace (minutes)**, **max active bookings per customer in this salon**, **no-show limit after which a customer is blocked at this salon**. Cap total booking duration so a booking needs at most 8 slot units (rules limit).
- Staff: names, active flag, weekly hours, weekly days off, specific days off.
- Emergency closure (existing behavior): close rest of today or a time range, all or one barber, message to customers, auto-cancel affected bookings, WhatsApp list.
- **Leave requests**: staff requests days off; the owner sees **the bookings affected on those days before approving**; approval applies the days off; affected bookings are handled with the existing "cancel and notify" flow.
- Cashier: **cash only**. Keep a simple walk-in payment log (no manual bookings: bookings come only from the app). **No commission feature.**

## 4. Customer experience
- Salon list with a sort chooser: **nearest / highest rated / open now**; search by salon name; "nearest" lists **all salons ordered by distance** (no radius cut). If GPS is denied the customer types a **governorate/city/area** instead.
- Salon page shows: **services and prices (respecting the hide-price flag), working hours, barber names, ratings and comments, a "Directions" button (Google Maps link)**. No photos in v1.
- **Favorites**: save salons.
- Booking: choose services (multi), then a **specific barber or "any available barber"** (auto-assign to a free barber who offers the chosen services), day, time. Respect salon unit, hours, days off, closures, leave, max active bookings, no-show block, and subscription state.
- Reminders without push: **"Add to calendar"** (.ics or native calendar plugin with an alarm) + in-app reminder when the app opens + prefilled WhatsApp message to the salon.
- Cancellation until the salon's deadline; the salon's late policy is shown at booking.
- **Reviews**: stars + comment, only for a booking that was **paid/completed**, one per booking; the customer can **edit or delete it at any time** (aggregates must handle deltas). The salon shows its rating normally regardless of count.
- Account deletion in-app (required by both stores): deletes the Auth user and **anonymizes old bookings** (blank name and phone, keep for reports); remove favorites/profile.

## 5. Subscription and platform admin
- Monthly subscription per salon; **price grows with the number of active barbers** (configurable tiers in `config/pricing`). **7-day free trial** from salon creation. Payment is **outside the app** (Vodafone Cash / InstaPay); the platform admin marks it paid.
- Store a single `activeUntil` per salon (trial end or paid-until). Effective state is computed from time, **in rules and in the client**: before `activeUntil` = active; for 7 days after = **grace** (warning banner for owner and staff); after that = **suspended** (hidden from search, no new bookings in rules, owner panel shows only the "contact admin" screen; existing bookings preserved). Explicit `status` field for admin actions: `active | suspended | removed`.
- Salons are visible to customers automatically once the profile is complete; the admin can suspend/remove any salon.
- Salon -> admin contact: **a WhatsApp button with the admin number and an in-app request form** (`subscriptionRequests` collection visible to admins).
- Admin panel (in the same app): salon list with search and filters (trial ending, grace, suspended), open a salon, set `activeUntil`/tier, suspend/remove, view reported reviews and delete them, view subscription requests.
- Compliance note (write `COMPLIANCE.md`): Apple and Google restrict selling or unlocking in-app digital services without their billing. Document the options (business-to-business tool sold outside the app with no payment link inside the app, or store billing) and mark it as needing verification against current policies before release.

## 6. Notifications and automation without a server
- Salon owner/staff: realtime Firestore listener (scoped to their own bookings) shows an in-app banner/sound "تم حجز موعد" and a local notification when possible. Prefilled WhatsApp link for the customer to message the salon after booking.
- **No-show auto-release without a scheduler**: each slot doc has `releaseAt = start + lateMin`; availability treats a still-`booked` booking as released after `releaseAt`, and rules allow a new booking to overwrite a slot whose `releaseAt` has passed. Marking arrival/paid sets `releaseAt` to the booking end. The owner/staff "لم يحضر" button records the no-show and increments the customer's no-show counter for that salon.
- **Subscription state** is time-based (section 5), no job needed.
- Optional later: feature-flagged FCM push (needs a server); keep the adapter but off.

## 7. Data model and quota strategy (Firestore)
- `users/{uid}`: `{role, name, phone, email, lang, salonId?, favorites[], guideProgress{}}`
- `salons/{salonId}`: profile, geo `{lat,lng,hash}`, governorate, city, area, `ownerUid`, `phone`, `activeUntil`, `status`, `settings{unit,maxDays,cancelHrs,lateMin,maxActive,noShowLimit}`, `services[]`
- `salons/{id}/staff/{id}`, `/bookings/{id}`, `/slots/{day_staffId_unit}` (with `releaseAt`), `/closures`, `/leaveRequests`, `/sales`, `/customers/{uid}` (visits, noShows, active count), `/reviews/{bookingId}`, `/stats/rating`
- `staffInvites`, `salonPhones`, `subscriptionRequests`, `config/pricing`
- **Directory bundles**: to avoid reading every salon doc, keep compact public summaries (id, name, area, lat/lng, rating, hours summary, activeUntil, status) in a few bundle docs per governorate (`directory/{governorate}`), each salon editing only its own key via rules; the client reads 1-2 docs, caches locally (IndexedDB) with a TTL, and sorts/filters by distance client-side. Design rating aggregation so customers can update the aggregate only together with a valid review (rules can use `getAfter` on a review path passed in the write) or, if too fragile, document a simpler fallback.
- Use collection-group queries for "my bookings across salons". Avoid unbounded listeners and large scans; use limits and pagination; cache static data (salon settings) aggressively.
- Provide a **migration or wipe** for the current single-shop data (it is test data; wiping is fine).

## 8. Languages and look
- Arabic (RTL) and English (LTR) with an i18n layer (string tables, direction switch, formatting, saved in profile). Theme **follows the phone setting (light/dark)**. Keep the current visual style; no redesign.
- App name is **not decided**: centralize `APP_NAME_AR/EN`, bundle id and icons in one config so it can change. Candidate names: دَوْر, قَصّة, موعدي, حلّاقي, Fresh Cut, حجزلي (availability on stores and trademarks not checked).

## 9. Guide assistant (onboarding), scripted not AI
- Friendly, interactive step-by-step guide that greets the user **by the name they entered** ("أهلًا بيك يا {name}") and teaches by doing, with progress, skip, resume (progress saved in `users/{uid}.guideProgress`) and re-open from a Help button.
- Customer path: confirm name and phone -> allow location or type governorate/area -> pick a salon -> choose services -> choose barber or any barber -> book the first appointment -> add to calendar.
- Salon owner path: salon name and phone -> governorate/area + location (GPS or address) -> services and prices -> invite staff by Google email -> set working hours and days off -> booking policies -> preview as a customer -> done. Staff path: short tour of their own page and leave requests.
- No LLM calls (no paid services); highlight real UI elements (coach marks).

## 10. Native packaging (Android + iOS stores)
- Wrap the web app with **Capacitor** (Android and iOS). Native plugins: Google sign-in for Firebase Auth, Sign in with Apple, Geolocation, Local Notifications, Calendar (or .ics share), Share/Open-URL for WhatsApp and Maps.
- iOS needs an Apple Developer account (about $99/year) and macOS builds; provide a **cloud-build path** (e.g., Codemagic or Xcode Cloud) since the owner works from a phone. Android: AAB, Play App Signing, closed-testing requirement for new personal accounts (verify current rules).
- Store requirements: privacy policy page, Data safety / privacy labels, in-app account deletion, review notes, `COMPLIANCE.md`. Write `RELEASE.md` (Arabic, step by step).

## 11. Build order (finish and test each phase, then stop and report)
0. Extract scheduling logic (hours, days off, closures, overlap, late release) from `common.js` into a tested module; add i18n scaffolding; add the service layer.
1. Multi-tenant data model + Firestore rules + **emulator rules tests for every role and attack**.
2. Auth, role selection, onboarding of salon/customer, staff invites and acceptance.
3. Salon setup screens and staff-isolated pages (own appointments and own revenue only).
4. Directory bundles + customer discovery (GPS/manual area/search/sort), salon page, favorites, "my bookings".
5. Booking flow with rule-enforced validation, any-barber assignment, limits, no-show blocks and release, closures, leave requests.
6. Reviews with aggregate handling, owner replies, report -> admin delete, edit/delete by customer.
7. Subscription states + platform admin panel + subscription requests.
8. English translation, RTL/LTR polish, dark mode.
9. Guide assistant.
10. In-app realtime booking alerts, WhatsApp/Maps/calendar integrations.
11. Capacitor Android/iOS builds, compliance docs, release guides, optional FCM adapter (off).

## 12. Deliverables and rules of engagement
- Code with small commits; `npm test` passes (scheduling unit tests, rules tests with the Firebase emulator, UI smoke tests where practical).
- `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, emulator config. Deploy rules with the Firebase CLI from a Codespace; document it in `DEPLOY.md` (Arabic).
- `TESTING.md` (manual checklist on real Android and iPhone), `RELEASE.md`, `COMPLIANCE.md`, `PRIVACY.md`/privacy page.
- No secrets in client code. **Ask before** adding any paid service or new dependency, and before anything that would require the Blaze plan.
- Open points to confirm with me when you reach them: Nominatim vs GPS-only, final app name and bundle id, subscription tiers and prices, platform admin email(s), WhatsApp number for subscription requests.
