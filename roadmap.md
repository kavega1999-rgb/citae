# Agendo visual redesign

## Account control for the platform owner
- [x] "Cerrar sesión" on every signed-in screen; control panel reachable without owning a business.
- [x] Control panel: set a new password for an account; delete an account with its businesses and data after typing its email.
- [ ] Verify with the platform owner's session: sign-out, opening the panel without a business, a password change and a deletion on a test account.

## One-step sign-up and password recovery
- [x] Sign-up asks first name, last name, cell phone, email and password, with no email verification, and enters the panel directly.
- [x] "¿Olvidaste tu contraseña?" on sign-in; /recuperar sends the link and sets the new password.
- [ ] Verify a real reset email end to end: it needs /recuperar allowed as a redirect address in the Supabase project and a real inbox.

## Platform control, support, location and turn interval
- [x] Turn interval in the whole-week schedule editor (business and each professional).
- [x] Control panel at /superadmin for the platform owner only: accounts, businesses, trials of 15/20/30 days, paid time, block and reactivate, notes, WhatsApp to the owner.
- [x] Paused businesses: owner sees a renewal notice; booking link shows "Agenda en pausa" and the database refuses new bookings.
- [x] Support by WhatsApp (3045738917, editable) from the owner panel and renewal notices.
- [x] Business address and Google Maps link, with map and "Cómo llegar" on the booking page, receipt and WhatsApp confirmation.
- [ ] Verify the signed-in control panel and the embedded map on the user's own preview: no owner session can be opened here and Google Maps does not load in the sandbox.

## Client "Mis citas" on the booking link
- [x] Clients see upcoming and past appointments made from their device and open them to pay, cancel or download the receipt.
- [ ] Verify with a real booking on the published app.

## Phone-first pass and Kei Spa test business
- [x] Owner panel on phones: compact top bar, today's appointments first on Inicio, full-width action rows, payments and clients as cards, sideways topic chips in Negocio, 16px fields. Client booking scrolls to the times after picking a day. Checked at 390 px with sample data; 109 tests pass.
- [x] Test business Kei Spa (solo, professional Keila Vega, 5 services, 30% deposit, 4 payment methods with placeholder details) in the kavega1999 account; one account can now really own several businesses.
- [ ] Check the signed-in panel on a real phone: no owner session can be opened here.

## Booking alerts, client cancellation and receipt image
- [x] New-booking alert and client screen say "anticipo pendiente" or "reserva confirmada".
- [x] Client can cancel their own appointment; owner is alerted; the slot is freed.
- [x] Owner sets, in Negocio, how long before the appointment clients may still cancel.
- [x] Client can download a receipt image of the booking.
- [ ] Verify cancellation and the owner alert with a real booking on the published app: no genuine booking or owner device available here.

## Deposit proof alerts
- [x] Push alert to the owner when a client registers a deposit proof, opening Pagos; client button to notify the business by WhatsApp with a prefilled message; pending-proof count on Agenda, the Pagos tab and Inicio. 102 tests pass.
- [ ] Verify the alert on a real owner device and a real proof upload: needs the published app, an owner with alerts enabled and a genuine booking.

## Independent professional and simpler forms
- [x] Hide list-order inputs while preserving existing values.
- [x] Automatically create one professional for independent businesses, assign services and use the business schedule; rolled-back SQL rules pass.
- [x] Verify rules with rolled-back SQL tests and 91 unit tests; solo forms checked at 390/1280 px and real public slots displayed without booking. Signed-in owner saving remains untested.

## Independent professional and simpler forms
- [ ] Hide list-order inputs while preserving existing values.
- [ ] Automatically create one professional for independent businesses, assign services and use the business schedule.
- [x] Verify rules with rolled-back SQL tests and 91 unit tests; solo forms checked at 390/1280 px and real public slots displayed without booking. Signed-in owner saving remains untested.

## Guided new-business setup
- [x] Connect creation to five ordered setup sections with back/next controls using existing editors.
- [x] Verify ordered navigation, service assignment and weekly editor at 390/1280 px with simulated browser data. Real creation and saving await an authenticated owner session.

## Simpler business configuration
- [x] Separate business topics, compact professional/service lists and expandable schedule controls without changing saving logic.
- [x] Verify topic navigation, professional/service dialogs and weekly editor with simulated browser data at 390/1280 px; 80 tests pass, including preserving collapsed settings. Real signed-in saving remains untested: user-managed Supabase cannot mint a test session.

## Agendo rebrand
- [x] Update visible branding, page metadata, installable app name and A-based icons; preserve business links and saved reservation access.
- [x] Verify brand in desktop/mobile preview, registration page, app metadata and served icons; 79 tests pass and preview build OK. Physical-device installation remains untested.

## General-public look and fast experience
- [x] Neutral base palette with quick color palettes per business.
- [x] Client booking: progress bar, month calendar with availability dots, time chips, name + WhatsApp only, copy payment details, add to calendar. 75 tests pass.
- [x] Owner: whole-week schedule editor (templates, copy to days, daily break), close the rest of today, next appointment card, approve deposits from the appointment card, share link by WhatsApp and QR.
- [ ] Verify the signed-in owner screens (week editor, quick close, QR, next appointment) in the live UI: no test owner session available.
- [x] "Cualquiera disponible" professional option, business WhatsApp field with a client "Escribir al negocio" button, and owner navigation as four sections with a phone bottom bar. 79 tests pass; navigation checked at 393 and 1280 px.
- [ ] Verify "Cualquiera disponible" against a real business with two professionals and services: none exists in the database yet.

## Professional scheduling
- [x] Make professional weekly hours authoritative, with business hours as fallback for professionals without their own schedule.
- [x] Add business/professional closures by hours or whole dates, hidden from public availability.
- [x] Enable safe appointment rescheduling without changing services or payments.
- [x] Run scheduling tests and public desktop/mobile checks; preview builds successfully.
- [ ] Verify closures and appointment moves in the authenticated live UI: external Supabase has no available managed session.

## Multi-business CITAE
- [x] Generate the client link automatically from the business name during business creation, with an optional manual override and a short-link warning; 9 focused tests pass, full suite 47 pass, preview build OK.
- [x] Enable business-owner registration, separate business configuration and shareable booking links; support a business agenda and a solo professional while preserving pilot records and securing tenant isolation. 30 tests pass; two-business database tests ran with rolled-back fixtures; real pilot catalog and availability checked on desktop/mobile.
- [ ] Verify complete signup/onboarding, copying a business link and authenticated payment approval through the live UI: external Supabase has no managed test session; email signup settings remain unverified.

- [x] Refresh all screens with Sora/Manrope, a cleaner CITAE palette, clearer hierarchy and mobile-friendly controls; preserve connected operations. All 25 tests pass; desktop/mobile layouts and navigation checked without overflow or runtime errors. Authenticated admin views remain unavailable for live inspection.

- [x] Apply CITAE identity and shared visual system.
- [x] Present administrative views with neutral unavailable-data states.
- [x] Present the public booking experience without changing booking logic.
- [x] Verify navigation and mobile layout; preserve all Supabase and authentication files.

## Phase 2: public business settings
- [x] Read public configuration through the existing browser RPC and show business identity, currency and deposit.
- [x] Keep payment details exclusive to the payment stage without adding booking or upload operations.
- [x] Run tests and verify live settings, error and missing states on desktop and mobile.

## Complete system using existing Supabase
- [x] Allow editing each WhatsApp confirmation before opening WhatsApp, with restoration of the original reservation message; eight focused tests pass and preview build OK. Live authenticated flow remains unverified without an external Supabase session.
- [x] Add direct WhatsApp confirmation buttons in Pagos and Reservas, enabled after approval, with real booking details and approved-payment totals; no WhatsApp Business API. All 23 tests pass; preview build OK. Arrival instructions omitted because no existing field provides them; authenticated button flow awaits available external Supabase session.
- [x] Fix payment-proof registration rejected by existing RPC permissions; explain client confirmation delivery.
- [x] Connect administrative sign-in and owner-authorized data access.
- [x] Enable services, clients, settings, working hours and blocked times editing.
- [x] Connect reservation lists, calendar, notes, cancellation and payment review.
- [x] Complete public availability, booking creation, payment proof and status retrieval.
- [x] Run 13 tests and desktop/mobile checks with real services and availability.
- [ ] Verify authenticated administrative changes and payment review end-to-end: external Supabase has no available managed test session.
- [ ] Verify live reservation creation and proof upload end-to-end: needs legitimate booking details and a real proof; no invented production records created.
## Buscar citas por número
- [x] Pestaña «Buscar» en el enlace de reservas: consulta de solo lectura por número de WhatsApp, con límite de búsquedas.

## Permanent appointment deletion
- [x] Owner-only permanent deletion with confirmation, associated payments/services and proof cleanup, accessible from Inicio, Reservas and Calendario.
- [x] Confirmation, cancellation, rejected deletion and agenda refresh covered by tests; all 157 tests pass. Existing live RPC verifies active-business ownership and denies anonymous execution.
- [ ] Verify a real deletion and proof cleanup in the signed-in panel: the external Supabase project cannot provide a managed owner session here.

## Simple owner dashboard
- [x] Put clear daily cards first, highlight the next appointment and order the daily agenda with readable states; preserve all management actions.
- [x] Check calculations and phone/desktop presentation with simulated data at 390/1280 px; date changes update daily totals and appointments. All 159 tests pass and build OK.
- [ ] Verify with a real owner session; none is available in this external Supabase project.
