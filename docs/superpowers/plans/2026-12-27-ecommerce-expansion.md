# Ecommerce Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the existing Sololit configurator into a bilingual, persistent ecommerce shop with server-priced orders, Packeta fulfilment, manual payment reconciliation, invoices, transactional email, protected customer tracking, and allowlisted administration.

**Architecture:** One Nuxt 4 application runs SSR on the Nitro `node-server` preset with same-origin APIs, server-only integrations, SQLite/Drizzle persistence, and one durable worker scheduler. A separately configured static build retains only the clearly labelled catalogue, configurator, local-cart, and legal preview. Tower workers implement disjoint file scopes in merge waves, followed by independent review and integrated Node, browser, security, and recovery verification.

**Tech Stack:** Nuxt 4.2.2, Vue 3.5, TypeScript, Nitro, Three.js 0.180, Node 22 LTS, SQLite WAL, Drizzle ORM, `better-sqlite3`, Zod, `fast-xml-parser`, `nodemailer`, `pdf-lib`, `@pdf-lib/fontkit`.

**Spec:** `docs/superpowers/specs/2026-12-27-ecommerce-expansion-design.md`

## Global Constraints

- Use SSR with Nitro `node-server` for full functionality and a separate `nuxt.preview.config.ts` with `ssr: false` for GitHub Pages. Never present the static preview as a working checkout.
- Use Node 22 LTS, the existing lockfile, one Node writer, one worker scheduler, SQLite WAL, foreign keys, a busy timeout, checked-in Drizzle migrations, and persistent private artifact storage.
- Validate every API body and query with strict Zod schemas. Reject unknown JSON properties and use the spec's `ApiError`, camelCase JSON, UUID, UTC ISO 8601, cursor, and no-store conventions.
- Store and transmit money only as integer minor units in CZK. Initial product prices are 59900 list and 29950 current for silver, charcoal, pearl, and burgundy; sand is 59900. Initial gross shipping configuration is 7900 for box, 8900 for branch, and 11900 for home delivery.
- Enable only MacBook Air 13 M2 initially, destinations CZ and SK, and delivery methods `packeta_box`, `packeta_branch`, and `packeta_address`. Maximum quantity is 10 per variant and 20 total items.
- Czech is the default at unprefixed URLs; English is equivalent below `/en`. Use `plutolabs.locale.v1`, `plutolabs.cart.v1`, and cart shape `{ "version": 1, "items": [{ "variantId": "uuid", "quantity": 1 }] }` exactly.
- The only payment provider is `placeholder`. It returns pending, collects no card data, charges nothing, and leaves new orders `awaiting_payment` until staff record an external payment.
- Customer management tokens contain 256 random bits, are stored only as SHA-256 hashes, expire after 90 days, and are generation-checked. `__Host-pluto_order` is Secure, HttpOnly, SameSite Strict, Path `/`, without Domain, and lasts seven days.
- Admin sessions use server-verified Google tokens, exact `ADMIN_EMAILS` matching, database-backed hashed session IDs, CSRF and Origin checks, and `__Host-pluto_admin` with the same cookie flags. Idle and absolute lifetimes are 8 and 12 hours.
- Keep Three.js client-only. Browser code must never import server services or receive Packeta, SMTP, session-signing, or admin-allowlist secrets.
- Target WCAG 2.2 AA at 320 px, desktop, keyboard-only operation, reduced motion, and 200 percent text zoom. Use native controls, persistent labels, linked error summaries, visible focus, textual status, and accessible dialogs.
- Add no search route, search control, text-search query, customer accounts, online card flow, free-shipping threshold, marketing email, or mailto order fallback.
- Add no test framework or test files. Verify with production builds, inline Node scripts, direct API calls, database inspection, controlled upstream doubles, and real browser assertions.
- Remove U+00B7 and U+22C5 from tracked source, content, documentation, email, HTML invoices, and PDFs, including mathematical comments and decorative separators. The implementation plan itself must pass the same scan.
- Credentials belong only in the deployment secret store. `.env.example` contains names and non-secret placeholders only. Never commit `.env`, databases, logs, generated invoices, labels, `.nuxt`, or `.output`.

## Review Focus

1. **Uncertain Packeta creation:** a timeout, crash, expired lease, or local-write failure after dispatch must never retry creation automatically; expect `reconciliation_required`, stale-worker write rejection, and explicit found or not-found reconciliation. Verification: Task 5 Steps 7-10 and Task 9 Step 7.
2. **Replay and access-generation races:** repeated checkout keys and concurrent token minting or revocation must not duplicate orders or revive access; expect one order and initial email job, a 409 for a changed replay, and every old token and cookie denied. Verification: Task 3 Steps 5-7, Task 6 Step 6, and Task 9 Step 5.
3. **Hostile or stale pricing input:** browser totals, unknown variants, inactive points, over-limit quantities, stale feeds, and VAT rounding must never change authoritative arithmetic; expect strict rejection or localized warnings and exact line-sum totals in minor units. Verification: Task 1 Step 6, Task 2 Step 6, Task 3 Step 4, and Task 4 Step 5.
4. **Partial document or email failure:** SMTP, font, PDF, and Packeta read failures must leave valid orders and issued snapshots intact, expose safe retryable failures, and avoid duplicate application effects. Verification: Task 6 Steps 5-7 and Task 9 Step 7.
5. **Cross-boundary disclosure:** order numbers, another customer's cookie, an admin cookie on customer artifacts, forged sessions, static hosting, or built client inspection must not reveal protected data or secrets. Verification: Task 3 Step 7, Task 7 Step 7, and Task 9 Steps 4 and 8.

## Ownership and Merge Order

- **Wave 0:** Task 1 merges first and freezes shared API types, schemas, database tables, pricing, and job helpers.
- **Wave 1:** Tasks 2 and 3 have disjoint scopes and can run in parallel. Task 3 uses Task 1 pricing and job interfaces, not Task 2 source. Both can seed Packeta rows directly for isolated pricing verification.
- **Wave 2:** Tasks 5, 6, and 8 can run in parallel after their stated dependencies merge. Task 5 integrates Task 3 and populates the Packeta tables that Task 1 pricing reads. Task 6 integrates Task 3. Task 8 integrates Task 2.
- **Wave 3:** Tasks 4 and 7 can run in parallel after Tasks 5 and 6 merge. Task 4 integrates Tasks 2, 3, 5, and 6. Task 7 integrates Tasks 3, 5, and 6. Their file scopes are disjoint.
- **Wave 4:** Task 9 alone owns worker composition, CI/deployment, and whole-system acceptance after every earlier task merges. Independent reviewers gate every merge. Push to GitHub only after all reviews and launch checks pass.
- Workers add or modify only files listed in their task. Cross-scope discoveries become tower findings. Interface changes require tower coordination and a plan update before implementation.

### Task 1: Runtime, Data, Pricing, and Job Foundation

**Files:**
- Modify: `package.json`, `package-lock.json`, `nuxt.config.ts`, `.env.example`, `.gitignore`
- Create: `nuxt.preview.config.ts`, `drizzle.config.ts`, `drizzle/0000_initial.sql`
- Create: `shared/types/api.ts`, `shared/schemas/api.ts`, `shared/content/legalVersions.ts`
- Create: `server/database/schema.ts`, `server/database/client.ts`, `server/database/migrate.ts`, `server/database/seed.ts`
- Create: `server/utils/config.ts`, `server/utils/http.ts`, `server/utils/security.ts`, `server/middleware/security.ts`, `server/plugins/startup.ts`
- Create: `server/services/pricing.ts`, `server/services/jobs.ts`, `server/api/health.get.ts`

**Interfaces:**
- Produces every shared type in spec sections 9-11 from `shared/types/api.ts`, including `Locale`, `CountryCode`, `DeliveryMethod`, `OrderStatus`, `Money`, `AddressInput`, `CustomerInput`, `CartItemInput`, `EmailType`, `DeliveryInput`, `PricedItem`, `PriceBreakdown`, all request and response types, `AdminOrderDetail`, `AdminEmailPreview`, and `ReconcilePacketRequest`.
- Freezes `LEGAL_VERSIONS = { terms: '2026-12-27.1', privacy: '2026-12-27.1' } as const` and `LegalVersions = typeof LEGAL_VERSIONS` in isomorphic `shared/content/legalVersions.ts`. It imports no browser or server module, so Tasks 1, 3, and 8 share one source without a circular dependency. Server-only `requireLegalVersionConfiguration(): LegalVersions` returns configured versions only when `TERMS_VERSION` and `PRIVACY_VERSION` exactly equal these constants and otherwise throws safe code `legal_version_mismatch`.
- Defines isomorphic `InvoiceSupplierSnapshot = { legalName: string, companyId: string, address: string, email: string, vatId: string | null, nonVatPayerWording: string | null }` and `InvoiceLineSnapshot = { kind: 'product' | 'shipping', description: string, quantity: number, unitGrossMinor: number, lineGrossMinor: number, lineNetMinor: number, lineVatMinor: number, vatRateBps: number, sortOrder: number }`.
- Defines `InvoiceSnapshot = { id: string, orderId: string, orderNumber: string, number: string, locale: Locale, issuedAt: string, taxableSupplyDate: string, supplier: InvoiceSupplierSnapshot, customer: CustomerInput, billingAddress: AddressInput, delivery: AdminOrderDetail['delivery'], items: InvoiceLineSnapshot[], currency: 'CZK', subtotalMinor: number, shippingMinor: number, vatMinor: number, totalMinor: number, vatRateBps: number, vatPayer: boolean, paymentReference: string | null, artifactStatus: 'pending' | 'ready' | 'failed' }`. It excludes `pdfPath`, management tokens, notes, and session data; browser components may use type-only imports, while runtime reads remain server-only.
- Produces `Database`, `DbExecutor`, and `transaction<T>(fn: (tx: DbExecutor) => T): T` from `server/database/client.ts`. `transaction` uses Drizzle's synchronous `better-sqlite3` transaction with `BEGIN IMMEDIATE`; nested service calls accept the supplied executor rather than opening another transaction. Network calls and PDF generation stay outside it.
- Produces `priceCart(input: QuoteRequest): Promise<Omit<QuoteResponse, 'quoteId' | 'expiresAt'>>` and `createQuote(input: QuoteRequest): Promise<QuoteResponse>` from `server/services/pricing.ts`. The quote token is a signed, expiring canonical cart, delivery, and timestamp encoding, not a database row.
- Produces `GrossLine = { kind: 'product' | 'shipping', quantity: number, unitGrossMinor: number, lineGrossMinor: number, sortOrder: number }`, `TaxLine = GrossLine & { lineNetMinor: number, lineVatMinor: number, vatRateBps: number }`, and `calculateTaxLines(lines: GrossLine[], vatPayer: boolean, vatRateBps: number): { lines: TaxLine[], subtotalMinor: number, shippingMinor: number, vatMinor: number, totalMinor: number }`. Net per line is `round(lineGrossMinor / (1 + vatRateBps / 10000))`; VAT is gross minus net.
- Produces `JobType = 'email' | 'invoice' | 'create_packet' | 'sync_packet' | 'packeta_feed' | 'cleanup'`, `JobRecord`, `EnqueueJobInput`, and `enqueueJob(executor: DbExecutor, input: EnqueueJobInput): string`.
- Produces `JobHandler = (job: JobRecord) => Promise<void>`, `registerJobHandler(type: JobType, handler: JobHandler): void`, `getJobHandler(type: JobType): JobHandler`, `claimNextJob(workerId: string, leaseDurationMs: number): JobRecord | null`, `completeJob(jobId: string, workerId: string, leaseToken: string): void`, and `failOrdinaryJob(jobId: string, workerId: string, leaseToken: string, safeError: string): void`. Ordinary retryable jobs default to `maxAttempts: 8`; `failOrdinaryJob` schedules attempts 1-8 with jittered delays near 1, 5, 15, and 60 minutes, persists `failed` after attempt 8, and never schedules attempt 9. Permanent configuration or validation errors fail immediately.
- Produces `EmailBodies = { subject: string, textBody: string, htmlBody: string }` and `queueEmail(executor: DbExecutor, input: { orderId: string, type: EmailType, dedupeKey: string, manualResend?: boolean, rendered?: EmailBodies }): { emailId: string, jobId: string }`. It inserts a queued email row, with rendered bodies only when supplied, and an `email` job whose payload contains only `emailId`, `orderId`, and `type`. Raw management URLs may exist only in protected email bodies, never job payloads.
- Produces `requireCheckoutConfig()`, `assertOrigin(event)`, `apiError(event, status, code, fields?)`, `rateLimit(event, className, identity?)`, `signedCursor(payload)`, and `readJsonBody(event, schema, maxBytes)`.

- [ ] **Step 1: Add locked runtime dependencies and build modes**

Add the listed production libraries, Drizzle Kit and required type packages as development dependencies, and scripts `db:migrate`, `db:seed`, `build`, and `generate`. `build` uses the full config; `generate` explicitly uses `nuxt.preview.config.ts`. Enable SSR and `node-server` in the full config, disable SSR in preview, and keep viewer imports behind mounted lifecycle or `ClientOnly`. At preview build time, serialize only the non-secret seed catalogue and its generation date into preview-only public runtime config. Prerender only the viewer, cart shell, checkout explainer, and legal routes in both languages; dynamic order, invoice, email-preview, and admin routes must be absent or render the unavailable explanation.

- [ ] **Step 2: Define the complete configuration contract**

Copy every variable name from spec section 18 into `.env.example` with empty or clearly non-secret placeholders, plus optional `PACKETA_FEED_SEASONAL_HOURLY=false`. Set the documented example `TERMS_VERSION` and `PRIVACY_VERSION` to the non-secret values in `LEGAL_VERSIONS`. Map private values only under server runtime config. Expose only the Google client ID, site URL, preview flag, legal versions, and non-secret seller presentation data through public runtime config. Startup invokes `requireLegalVersionConfiguration` and must fail closed when checkout is enabled and required seller, shipping, session, SMTP, Packeta, payment instruction, database, storage, or legal configuration is invalid. `PAYMENT_PROVIDER` accepts only `placeholder`.

- [ ] **Step 3: Create strict shared contracts and HTTP protections**

Transcribe the spec's API shapes into TypeScript and strict Zod schemas, including delivery discriminated unions, E.164 phone normalization, CZ and SK postal validation, bounded strings and arrays, finite WGS84 coordinates, idempotency keys, reconciliation, and admin cursors. Add body limits, JSON content-type enforcement, safe request IDs, no-store headers, CSP, nosniff, frame denial, Referrer-Policy, Permissions-Policy, and trusted-proxy handling. Set admin login to 10 per 15 minutes, order creation to 3 per minute and 10 per hour, recovery to 5 per 15 minutes plus a stricter per-email limit, and general API traffic to 120 per minute, always returning `Retry-After`. Do not add CORS or a `q` parameter.

- [ ] **Step 4: Create schema, migration, and seed data**

Implement every table, key, unique constraint, JSON snapshot, index, dispatch field, and retention field in spec section 12. Use `PL-YYYY-NNNNNN` and `INV-YYYY-NNNNNN` sequence protection, one shipment and invoice per order, packet-ID uniqueness, token-generation indexes, and job lease and dedupe indexes. Seed one product, all five colour variants for Air 13 M2, both locales, configured prices and weights, and unavailable model IDs without enabling their geometry. Set WAL, foreign keys, and busy timeout at every connection.

- [ ] **Step 5: Implement authoritative pricing and durable enqueue helpers**

Reload variants, point or carrier snapshots, shipping configuration, and tax configuration on every quote. Enforce availability, quantity, country, active frontend point, matching point country, home-address structure, exactly one enabled home carrier, and stale-feed cutoffs. Cache points with `feed_stale` through 72 hours and reject newer pickup orders after that cutoff. Use integer arithmetic and a 15-minute signed quote expiry. Keep idempotency and job payloads free of tokens, credentials, request bodies, and PDF content.

- [ ] **Step 6: Verify arithmetic and fail-closed startup with inline assertions**

Run `npm ci`, `npm run db:migrate`, `npm run db:seed`, and `npm run build`. Then run `node --input-type=module` assertions against the built application or exported pricing module for: two 29950 items plus 7900 shipping equals 67800; sand has no sale; 10 per variant and 20 total are enforced; VAT line gross equals net plus VAT and summed line VAT equals order VAT; non-VAT mode has zero VAT; omitted delivery returns null `totals`; a 24-hour feed warns and a feed older than 72 hours rejects. Start with checkout enabled and one required setting absent and expect a safe nonzero startup failure without the setting's value in output. Repeat with `TERMS_VERSION` different from `LEGAL_VERSIONS.terms` and expect startup code `legal_version_mismatch`; matching configuration returns the frozen pair from `requireLegalVersionConfiguration`.

- [ ] **Step 7: Commit the foundation**

```bash
git add package.json package-lock.json nuxt.config.ts nuxt.preview.config.ts .env.example .gitignore drizzle.config.ts drizzle shared server
git commit -m "feat: add ecommerce runtime and persistence foundation"
```

### Task 2: Localized Storefront, Configurator, Cart, and Catalogue

**Files:**
- Modify: `app/app.vue`, `app/assets/css/main.css`, `app/types/global.d.ts`
- Modify: `app/components/ViewerConfigurator.vue`, `app/components/OrderSummary.vue`, `app/composables/useShop.ts`
- Modify: `app/pages/index.vue`, `app/pages/login.vue`, `app/viewer/scene.js`
- Create: `app/components/ShopHeader.vue`, `app/components/ShopFooter.vue`, `app/components/LocaleSwitcher.vue`, `app/components/ErrorSummary.vue`, `app/components/QuantityStepper.vue`, `app/components/PreviewNotice.vue`
- Create: `app/composables/useLocale.ts`, `app/composables/useCart.ts`, `app/composables/useCatalog.ts`, `app/composables/useQuote.ts`, `app/composables/usePreview.ts`
- Create: `app/i18n/index.ts`, `app/i18n/cs.ts`, `app/i18n/en.ts`, `app/utils/money.ts`
- Create: `app/pages/cart.vue`, `app/pages/en/index.vue`, `app/pages/en/cart.vue`, `app/pages/en/login.vue`
- Create: `server/services/catalog.ts`, `server/api/catalog.get.ts`, `server/api/cart/quote.post.ts`

**Interfaces:**
- Consumes `CatalogResponse`, `QuoteRequest`, `QuoteResponse`, `CartItemInput`, `Money`, `createQuote`, and `DbExecutor` from Task 1.
- Produces `getCatalog(locale: Locale): Promise<CatalogResponse>` and the two public endpoints exactly as specified. No arbitrary catalogue filters are accepted.
- Produces `useCart()` with `items: Readonly<Ref<CartItemInput[]>>`, `itemCount: ComputedRef<number>`, `add(variantId: string, quantity?: number): { ok: boolean, code?: string }`, `setQuantity(variantId: string, quantity: number): { ok: boolean, code?: string }`, `remove(variantId: string): void`, and `clear(): void`. Storage contains no price, personal data, Google token, or management token.
- Produces `useLocale()` with `locale: ComputedRef<Locale>`, `setLocale(locale: Locale): Promise<void>`, `localizedPath(path: string, locale: Locale): string`, and `t(key: MessageKey): string`. Switching preserves only the equivalent route and order-number path parameter.
- Produces `formatMoney(money: Money, locale: Locale): string`, using `cs-CZ` or `en-CZ` and minor units.
- Extends `window.__viewer` with `setLocale(messages: ViewerMessages): void` and `setReducedMotion(reduced: boolean): void`; existing `getStats`, `setSuspended`, and colour events continue to work.

- [ ] **Step 1: Build the shared bilingual shell and tokens**

Extend the existing neutral visual system into shared width, spacing, focus, muted, danger, warning, success, control, badge, table, and dialog tokens. Add the common brand, cart quantity, locale switch, and legal footer to every shop page. Implement canonical, `hreflang` for `cs`, `en`, and `x-default`, localized metadata, `<html lang>`, route heading focus, and the dismissible browser-language suggestion without silently overriding Czech.

- [ ] **Step 2: Replace browser-priced selection with catalogue binding**

Load `GET /api/catalog?locale=cs|en`, map variant IDs to the existing Air 13 M2 geometry and colour swatches, and keep unavailable models disabled. Replace `ShopOrder` and `priceForColour` with selected variant state and server `Money`. Add Add to cart and Buy now with layout-preserving progress and a polite success announcement. Buy now adds or merges the selected variant and opens the localized cart.

- [ ] **Step 3: Implement the versioned local cart and server quote UI**

Parse `plutolabs.cart.v1` defensively, resetting only invalid cart storage and showing a non-blocking explanation. Merge only identical variants, cap quantities, render unavailable, stale, empty, and over-limit states, and count total quantity in badges. `POST /api/cart/quote` drives line prices and subtotal; delivery and totals remain null until delivery is supplied. Price changes are shown before checkout. Static preview uses a generation-dated non-secret catalogue snapshot and displays the localized server-only notice instead of calling quote.

- [ ] **Step 4: Make viewer controls accessible and localized**

Use roving radio keyboard behavior, localized colour names, visible selection beyond colour, equivalent textual product controls, 44 px practical targets, and reduced-motion behavior that disables automatic rotation and nonessential transitions. Replace all viewer middle-dot punctuation and the mathematical middle-dot comment with words, commas, line breaks, or CSS borders. Redirect `/login` and `/en/login` to their localized checkout routes.

- [ ] **Step 5: Verify catalogue, cart, and localization in a real browser**

Run `npm run build` and `npm run generate`. In Czech and English, add two different variants, merge an identical variant, edit and remove quantities, reload, and inspect local storage to assert only version, variant IDs, and quantities remain. Assert displayed prices equal API values and unavailable variants cannot be added. Limit this wave's static-preview gate to `/`, `/en`, `/cart`, and `/en/cart`: assert the generation-dated catalogue and local cart work, `/api/cart/quote` is never called, and the localized server-only notice is visible. Task 4 owns and verifies the checkout explainer, mailto removal, and absence of fabricated confirmation. At 320 px, desktop, 200 percent zoom, keyboard-only, and reduced motion, assert one H1, labelled controls, visible focus, no keyboard trap, no horizontal overflow, and no automatic rotation.

- [ ] **Step 6: Exercise API rejection and punctuation scans**

Use inline Node `fetch` assertions for exact catalogue prices, no-delivery null totals, server-delivered totals, invalid UUID, unavailable variant, fractional or excessive quantity, unknown property, unsupported locale, and rejected `q`. Run `git grep -nP '[\x{00B7}\x{22C5}]' -- app shared server docs` and expect no matches; if the command finds a match, fix it before commit. Request `/search` and `/en/search` and expect 404.

- [ ] **Step 7: Commit the storefront scope**

```bash
git add app server/api/catalog.get.ts server/api/cart/quote.post.ts server/services/catalog.ts
git commit -m "feat: add localized server-priced storefront and cart"
```

### Task 3: Transactional Orders, Payment Placeholder, and Customer Access

**Files:**
- Create: `server/services/orders.ts`, `server/services/orderAccess.ts`, `server/services/orderSessions.ts`, `server/services/payment.ts`, `server/services/idempotency.ts`
- Create: `server/api/orders.post.ts`, `server/api/public/orders/access.post.ts`, `server/api/public/orders/logout.post.ts`, `server/api/public/orders/[orderNumber].get.ts`

**Interfaces:**
- Consumes `priceCart`, `transaction`, `DbExecutor`, `queueEmail`, configuration, security helpers, and all shared API types from Task 1.
- Produces `PaymentProvider` exactly as the spec defines and `placeholderPayment: PaymentProvider`.
- Produces `createOrder(input: CreateOrderRequest, context: { event: H3Event, idempotencyKey: string, requestIpHash: string }): Promise<CreateOrderResponse>`. One transaction writes order and item snapshots, consent, idempotency response, initial event, hashed checkout token, and `queueEmail` with dedupe key `email:{orderId}:order_confirmation:created`. The handler uses `event` to set a fresh order cookie on both first response and replay.
- Produces `getCustomerOrder(orderId: string): Promise<CustomerOrderResponse>` with no token hashes, notes, admin identities, job payloads, or unnecessary metadata.
- Produces `OrderTokenPurpose = 'checkout' | 'email' | 'recovery'`, `mintOrderToken(executor, { orderId, purpose }): { token: string, manageUrl: string, expiresAt: string }`, `rotateOrderToken(executor, orderId, purpose): { token: string, manageUrl: string, expiresAt: string }`, `revokeOrderAccess(executor, orderId): void`, `exchangeOrderToken(orderNumber, accessToken): Promise<{ orderId: string, expiresAt: string, cookie: string }>`, `requireCustomerOrder(event, orderNumber): Promise<{ orderId: string }>`, and `clearCustomerOrderCookie(event): void`. Rotation accepts the caller's transaction executor so recovery can rotate and enqueue its rendered email atomically.
- Produces `AuditActor = { actorType: 'customer' | 'admin' | 'system' | 'packeta', actorId: string | null }`, `AdminActor = { actorType: 'admin', actorId: string }` where `actorId` is the normalized admin email, `OrderEventInput = { orderId: string, actor: AuditActor, eventType: string, data: Record<string, unknown> }`, and `appendOrderEvent(executor: DbExecutor, input: OrderEventInput): string` returning the event ID.
- Produces `TransitionOrderInput = { orderId: string, expectedVersion: number, nextStatus: OrderStatus, paymentStatus?: CustomerOrderResponse['paymentStatus'], actor: AuditActor, eventType: string, data: Record<string, unknown>, paidAt?: string | null, refundedAt?: string | null, paymentReference?: string | null }` and synchronous `transitionOrder(executor: DbExecutor, input: TransitionOrderInput): number`. It checks the current version and legal transition, appends one actor-attributed event, and returns the incremented version.
- When `nextStatus` is `cancelled` or `refunded`, `transitionOrder` uses the same executor to `queueEmail` respectively as `order_cancelled` or `order_refunded` with dedupe key `email:{orderId}:{emailType}:{eventId}`. The order event, version update, email row, and job commit or roll back together. A pending cancellation queues nothing; stale or repeated transitions throw a stable conflict mapped to 409 without another email.

- [ ] **Step 1: Implement order creation and immutable snapshots**

Normalize input, reprice with `priceCart`, call `requireLegalVersionConfiguration`, require the request's `termsVersion` and `privacyVersion` to equal that returned pair, validate the enabled destination, and derive every stored amount and Packeta-insurance source from the fresh result. A stale request version returns `legal_version_mismatch` without an order. Generate the order number inside the transaction. Record acceptance time and a keyed IP HMAC, never the raw IP. Store versioned customer, billing, delivery, point, home-carrier, product, and legal snapshots. Initial status is `awaiting_payment`, payment status is `pending`, and provider reference is null.

- [ ] **Step 2: Implement permanent idempotency protection and safe replay**

Require a random 128-bit or stronger `Idempotency-Key`. Canonicalize the validated request, compare its hash, and store only a tokenless original response. Same key and hash returns the original order with `accessToken: null`, tokenless same-origin `manageUrl`, a fresh order cookie, and no second email job. Same key with a different request returns 409. Expire idempotency rows after 24 hours while retaining order-number uniqueness.

- [ ] **Step 3: Implement generation-bound management access**

Use cryptographic random tokens and SHA-256 hashes. Minting reads the generation and inserts in one `BEGIN IMMEDIATE` transaction. Exchange validates order ID and number, generation, revocation, and expiry before updating `last_used_at` and issuing the signed cookie. Every cookie request rechecks order ID and generation. Rotation revokes all rows and increments generation before inserting recovery. Revocation performs the same increment and revocation without minting. Logout clears only the current order cookie.

- [ ] **Step 4: Verify creation arithmetic and invalid delivery**

Create orders through `POST /api/orders` for box, branch, and home delivery using active test data. Inspect rows to assert integer totals, legal and product snapshots, current legal versions, and no browser-supplied amount fields. Assert invalid variants, inactive or country-mismatched points, missing or forbidden `pointId` and `address`, bad postal or phone values, stale legal versions, oversized bodies, and unknown properties return documented 400 or 422 codes with no order row.

- [ ] **Step 5: Verify replay and email-job atomicity**

Send the same key and canonical body twice and assert the same order number, one order, one initial event, one queued confirmation email and job, `accessToken` only on the first response, and a tokenless replay URL. Repeat with one changed field and expect 409 without new rows. Abort immediately before commit through a controlled database failure and assert no order, token, idempotency, or email rows survive. Separately drive `transitionOrder` to cancelled and refunded inside caller transactions and assert one event, one version increment, and one correctly deduped automatic email/job per effect; a forced failure after `queueEmail` rolls back all four effects, and a stale replay adds none.

- [ ] **Step 6: Verify token lifecycle and revocation races**

Exchange a valid token and assert cookie flags, 90-day token expiry, seven-day cookie expiry, and no raw token in the database. Expire, revoke, mismatch order number, or alter a token and expect identical 401 responses. Run concurrent rotation and token minting against the same order and assert every resulting row has the current generation or is revoked; old-generation exchange and cookies always fail. Assert audit payloads never include raw tokens or full requests.

- [ ] **Step 7: Verify cross-order authorization and response redaction**

Request the customer API with no cookie, order number alone, another order's cookie, an admin cookie, a forged signature, and a logged-out cookie. Expect 401 or 403 as documented and no response body differences that enumerate orders. Assert successful JSON matches `CustomerOrderResponse`, uses localized application invoice URLs, has `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, and contains no internal notes, hashes, job data, or admin identity.

- [ ] **Step 8: Commit order and customer-access services**

```bash
git add server/api/orders.post.ts server/api/public/orders server/services/orders.ts server/services/orderAccess.ts server/services/orderSessions.ts server/services/payment.ts server/services/idempotency.ts
git commit -m "feat: add transactional orders and secure customer access"
```

### Task 4: Checkout, Delivery Selection, Confirmation, and Tracking UI

**Files:**
- Modify: `app/pages/checkout.vue`, `app/composables/useGoogleAuth.ts`, `app/utils/googlePrefill.ts`
- Create: `app/pages/en/checkout.vue`, `app/pages/track.vue`, `app/pages/en/track.vue`
- Create: `app/pages/orders/[orderNumber]/index.vue`, `app/pages/en/orders/[orderNumber]/index.vue`
- Create: `app/components/checkout/ContactBillingStep.vue`, `app/components/checkout/DeliveryStep.vue`, `app/components/checkout/PacketaPointList.vue`, `app/components/checkout/ReviewStep.vue`, `app/components/checkout/PaymentPlaceholder.vue`
- Create: `app/components/OrderTimeline.vue`
- Create: `app/composables/useCheckout.ts`, `app/composables/useOrderAccess.ts`

**Interfaces:**
- Consumes storefront `useCart`, `useLocale`, `useQuote`, `formatMoney`, shared form components, and all public order APIs.
- Produces `useCheckout()` with persisted tokenless `form`, `delivery`, `quote`, `idempotencyKey`, `submit(): Promise<CreateOrderResponse>`, and `resetAfterPurchase(): void`. The random key is generated once per checkout attempt and reused after timeout or reload until success.
- Produces `useOrderAccess()` with `exchange(orderNumber: string, token: string): Promise<void>`, `load(orderNumber: string): Promise<CustomerOrderResponse>`, `recover(input: { orderNumber: string, email: string, locale: Locale }): Promise<{ accepted: true }>`, and `logout(): Promise<void>`.
- Consumes `GET /api/delivery/packeta/points` from Task 5, recovery and protected PDF from Task 6, and Task 6's server-rendered `/orders/{orderNumber}/invoice` and `/en/orders/{orderNumber}/invoice` HTML routes. Task 4 creates no invoice data loader and never imports `server/services/invoices` into browser code.

- [ ] **Step 1: Replace the email draft with three labelled checkout steps**

Remove all mailto construction and fabricated local confirmation. Implement contact and billing, delivery, and review with persistent labels, autocomplete, optional company and VAT fields, separate billing address, and copy-from-home delivery. Keep tokenless form state in session storage across reload and locale switch. Display linked localized error summaries and preserve layout during progress.

- [ ] **Step 2: Add accessible Packeta selection and fresh review quotes**

Implement box, branch, and home choices for CZ and SK, cursor pagination, country and type filters, and no text search. Render point name, street, city, postal code, sanitized plain-text opening hours, wheelchair state, and stale-feed warning. Request geolocation only after an explicit nearest action and handle denial without blocking selection. Refresh the quote at review and show price, availability, or feed changes before submission.

- [ ] **Step 3: Implement idempotent submission and the honest payment placeholder**

Review shows itemized product, shipping, VAT treatment, total, destination, required terms acceptance, and terms links that open without losing state. Placeholder copy explicitly says no online payment is taken and instructions arrive by email; render no card inputs or success-paid claim. Disable double submission, reuse the same key on timeout, clear only the purchased cart and checkout session state after success, and navigate to `manageUrl`.

- [ ] **Step 4: Implement confirmation, protected invoice, recovery, and logout**

Exchange a management token once, remove it with `history.replaceState`, and load the order through its cookie. Show `Order received`, `Payment pending`, line and delivery snapshots, localized timeline, expiry guidance, payment instructions, and invoice links only when issued. Link those URLs to Task 6's protected server-rendered HTML and PDF handlers; do not duplicate the invoice snapshot in `CustomerOrderResponse` or a client data endpoint. Recovery always shows a generic accepted response; logout denies subsequent API access.

- [ ] **Step 5: Exercise all browser checkout paths and stale inputs**

In both locales, complete guest checkout for box, branch, and home delivery in each enabled test country. Assert optional Google prefill occurs only after explicit action, every field remains editable, and no Google token appears in order requests. Simulate timeout and double click and assert one key, one order, and one confirmation job. Verify stale price, inactive point, invalid postal code, quantity abuse, geolocation denial, and stale feed produce safe localized errors and no unintended order.

- [ ] **Step 6: Verify customer browser security and accessibility**

Assert the token disappears from the visible URL, order pages load no third-party scripts, order number alone and logged-out sessions show no protected data, and customer cookies cannot open admin URLs. Navigate the full flow by keyboard at 320 px and 200 percent zoom; assert step labels, linked field errors, focus to error or confirmation headings, restrained live updates, no keyboard trap, and print-readable Czech and English invoices. Static preview must show the server-only explanation for quote, checkout, tracking, and invoice actions. Inspect generated `/checkout` and `/en/checkout` and assert no `mailto:` href, no fabricated confirmation, no order API request, and only the localized checkout explainer.

- [ ] **Step 7: Commit customer flows**

```bash
git add app/pages/checkout.vue app/pages/en/checkout.vue app/pages/track.vue app/pages/en/track.vue app/pages/orders app/pages/en/orders app/components/checkout app/components/OrderTimeline.vue app/composables/useCheckout.ts app/composables/useOrderAccess.ts app/composables/useGoogleAuth.ts app/utils/googlePrefill.ts
git commit -m "feat: add bilingual checkout and customer order flows"
```

### Task 5: Packeta Feeds, Durable Fulfilment, and Failure Recovery

**Files:**
- Create: `server/services/packeta/config.ts`, `server/services/packeta/feeds.ts`, `server/services/packeta/points.ts`, `server/services/packeta/client.ts`, `server/services/packeta/attributes.ts`, `server/services/packeta/packets.ts`, `server/services/packeta/status.ts`, `server/services/packeta/labels.ts`
- Create: `server/services/packeta/createPacketJob.ts`, `server/services/packeta/jobRecovery.ts`, `server/services/packeta/worker.ts`
- Create: `server/api/delivery/packeta/points.get.ts`

**Interfaces:**
- Consumes Task 1 database, jobs, `queueEmail`, pricing snapshots, security, and configuration; consumes Task 3 `appendOrderEvent` and `transitionOrder` without editing their files.
- Produces `PacketAttributes`, `PacketResult = { id: string, barcode: string, courierNumber?: string }`, `TrackingResult`, and `PacketaGateway`. Its methods are `createPacket(attributes: PacketAttributes): Promise<PacketResult>`, `packetCancel(packetId: string): Promise<void>`, `packetStatus(packetId: string): Promise<TrackingResult>`, `packetTracking(packetId: string): Promise<TrackingResult>`, `packetCourierTracking(packetId: string, courierNumber: string): Promise<TrackingResult>`, `packetCourierNumberV2(packetId: string): Promise<string>`, `packetLabelPdf(packetId: string): Promise<Buffer>`, and `packetCourierLabelPdf(packetId: string, courierNumber: string): Promise<Buffer>`. Only this server adapter substitutes private feed keys, sends the API password, converts minor units to decimal strings, or converts grams to kilograms.
- Produces `PacketaPointsQuery = { kind: 'box' | 'branch', countryCode: CountryCode, locale: Locale, limit: number, cursor?: string, lat?: number, lng?: number }`, `refreshFeeds(now?: Date): Promise<void>`, `listPoints(input: PacketaPointsQuery): Promise<PacketaPointsResponse>`, `synchronizeShipment(shipmentId: string): Promise<void>`, and `getLabel(shipmentId: string): Promise<Buffer>`.
- Produces synchronous `requestPacketCreation(executor: DbExecutor, input: { orderId: string, expectedVersion: number, actor: AdminActor }): number` and `reconcilePacket(executor: DbExecutor, input: ReconcilePacketRequest & { orderId: string, actor: AdminActor }): number`. Both use only the caller's transaction executor, append their actor-attributed audit event through that executor, and return the new order version. Task 7 reloads and returns `AdminOrderDetail`; it never appends a separate reconciliation event.
- Produces `FeedScheduleMode = 'standard' | 'seasonal_hourly'` and `getFeedSchedule(mode: FeedScheduleMode, localDate: string): Date[]`, interpreting `localDate` in `Europe/Prague`. `PACKETA_FEED_SEASONAL_HOURLY=false` selects standard and true selects seasonal hourly.
- Produces `runCreatePacket(jobId: string, workerId: string, leaseToken: string, gateway: PacketaGateway): Promise<void>` and `recoverExpiredJobs(now?: Date): Promise<number>` for direct controlled verification. Worker registration exports `registerPacketaJobHandlers(): void` and `startPacketaSchedules(): void` for Task 9.

- [ ] **Step 1: Implement bounded feeds and public point listing**

Use `https://pickup-point.api.packeta.com/v5/__API_KEY__/branch/json`, `https://pickup-point.api.packeta.com/v5/__API_KEY__/box/json`, and `https://pickup-point.api.packeta.com/v5/__API_KEY__/carrier/json` with server-only key substitution, country and language filters, bounded time and response sizes, safe snapshots, and serialized refresh. Keep these hosts and paths on a fixed allowlist. Store active `displayFrontend` box and branch points and configured home carriers per locale. Strip or narrowly sanitize upstream direction HTML and never embed upstream images or scripts. List with signed cursors, kind and country filters, limit 50 maximum, optional finite nearest sorting, and stale metadata; reject all text-search parameters.

- [ ] **Step 2: Implement packet attributes and safe XML API**

Use `https://www.zasilkovna.cz/api/rest` for the REST/XML packet API. Map the unique shop order number, contact, address ID, stored grand total, CZK, positive total weight, sender indication, structured home address, and configured dimensions exactly as spec section 14. Omit cash on delivery and never concatenate unsupported address detail into incompatible fields. Validate constraints at order creation and again before dispatch. Disable XML external entities, bound responses, map safe errors, and use only documented status and tracking operations.

- [ ] **Step 3: Implement the dispatch-marker worker protocol**

Use one active job per `create_packet:{orderId}:{creationAttempt}`. Commit `possibly_dispatched`, owner, lease, attempt, and absent-packet assertions before any upstream call. Commit returned identifiers only while the same freshly reloaded assertions hold. Every post-marker exception or uncertain local write enters best-effort `reconciliation_required`; no catch path requeues. A late response after lease loss changes no job, shipment, error, or version fields.

- [ ] **Step 4: Implement expired-lease recovery and reconciliation**

Recover `not_dispatched` by requeueing the same attempt without an upstream call. Recover `possibly_dispatched` without identifiers as failed plus shipment error, never retry. Finalize committed jobs with stored identifiers. Found reconciliation alone attaches identifiers, sets dispatch committed, clears errors, and queues sync. Not-found preserves the old marked job, increments the attempt, restores `not_created`, and permits exactly one new unmarked job. Require current order version, processing status, reconciliation error, no packet ID, and no running creation job. In the same caller-supplied transaction, append `packeta_reconciliation_found` or `packeta_reconciliation_not_found` with `actor.actorId`, the verification note, allowlisted identifiers, and server timestamp. Any assertion, sync-enqueue, version, or audit failure rolls back every job, shipment, order, and event write. `requestPacketCreation` likewise queues the job, changes state and version, and appends `packeta_creation_requested` with the admin actor atomically.

- [ ] **Step 5: Implement polling, status mapping, labels, and event email jobs**

Poll active packets every 15 minutes with jitter. Standard feed refresh runs at 07:17, 11:17, 15:17, and 19:17 in `Europe/Prague`; seasonal hourly mode runs at minute 17 every hour from 07:17 through 21:17 inclusive. Map numeric codes and `codeText`, deduplicate tracking events, preserve the last known customer state for unknown codes, and never mark unpaid orders paid. Implement `packetCancel` so pre-handover order cancellation waits for upstream confirmation whenever a packet is active; only the confirmed transition to cancelled calls Task 3 `transitionOrder`, which atomically queues `order_cancelled`. Queue other localized shipment emails by event ID. Retrieve internal or external-carrier labels through the correct operation and validate PDF magic bytes and maximum size before private storage.

- [ ] **Step 6: Verify feeds, attributes, and read-failure retries**

Against Packeta non-production or an authorized local `PacketaGateway` double, assert CZ and SK box, branch, and home mapping, disabled-carrier rejection, no credentials in browser responses or logs, sanitized opening hours, no cash on delivery, and correct decimal insurance and kilogram weight. Assert standard scheduling returns exactly the four pinned times and seasonal scheduling returns all 15 hourly times, including across Prague daylight-saving transitions. Inject read timeouts and malformed XML and expect safe 503 responses, jittered retries near 1, 5, 15, and 60 minutes, persisted safe errors for Task 7, and unchanged paid or order state. Drive eight failed attempts and assert `attemptCount: 8`, terminal `failed`, and no ninth upstream call or `runAt`.

- [ ] **Step 7: Verify explicit timeout and post-acceptance crash recovery**

Run an inline driver with `node --experimental-strip-types --input-type=module`, importing `runCreatePacket` by relative path against a temporary SQLite database and controlled gateway. Simulate an upstream timeout and assert `possibly_dispatched`, failed job, shipment error, and zero retries. Simulate a crash after gateway acceptance before identifier commit, restart, run `recoverExpiredJobs`, and assert `reconciliation_required` and exactly one `createPacket` call. Call found reconciliation with a test `AdminActor`; it must attach those identifiers, commit the old job, clear both errors, queue sync without another creation, and write one audit event containing that actor's normalized email and note. Force a failure after the audit insert and assert the entire reconciliation rolls back.

- [ ] **Step 8: Verify late success and local-write failure**

Delay gateway success until after lease recovery, then release it. Assert stale running, owner, lease-token, and expiry checks reject the commit and the stale error handler writes nothing; packet ID, job and shipment states, safe errors, and both versions remain recovered. Repeat with a forced database-write failure after acceptance and verify the same reconciliation path without another upstream call.

- [ ] **Step 9: Verify not-found and pre-dispatch restart**

Reconcile a separate uncertain dispatch as not found with the same test admin and assert the old marked job remains audit history, attempt increments, one new `not_dispatched` job is eligible, stale-attempt writes fail, and the not-found audit contains the normalized admin email. Assert `requestPacketCreation` also records that actor in the same transaction and rolls back completely on a stale version. Restart before the dispatch marker and verify safe requeue with no upstream call; restart after the marker and verify reconciliation rather than requeue. Ordinary expired jobs must recover without duplicating application effects.

- [ ] **Step 10: Commit fulfilment services**

```bash
git add server/api/delivery/packeta server/services/packeta
git commit -m "feat: add durable Packeta fulfilment and reconciliation"
```

### Task 6: Immutable Invoices, Transactional Email, and Recovery

**Files:**
- Create: `drizzle/0001_invoice_immutability.sql`
- Create: `server/assets/fonts/NotoSans-Regular.ttf` copied from the existing public font
- Create: `server/services/invoices.ts`, `server/services/invoiceHtml.ts`, `server/services/invoicePdf.ts`, `server/services/emailTemplates.ts`, `server/services/email.ts`, `server/services/documentJobs.ts`
- Create: `server/api/public/orders/recover.post.ts`, `server/api/public/orders/[orderNumber]/invoice.pdf.get.ts`
- Create: `server/routes/orders/[orderNumber]/invoice.get.ts`, `server/routes/en/orders/[orderNumber]/invoice.get.ts`

**Interfaces:**
- Consumes Task 1 tax lines, jobs, database, configuration, `InvoiceSnapshot`, and Task 3 order snapshots, `rotateOrderToken`, and `requireCustomerOrder`.
- Produces `issueInvoice(orderId: string): Promise<{ invoiceId: string, artifactStatus: 'ready' | 'failed' }>`, allocating `INV-YYYY-NNNNNN` transactionally and storing immutable supplier, customer, delivery, line, tax, and payment snapshots.
- Produces `getIssuedInvoiceByOrder(orderId: string): Promise<InvoiceSnapshot | null>` for the authorized customer HTML handlers in this task and the authorized admin HTML handler in Task 7. It returns the complete shared snapshot, never a filesystem path or token.
- Produces pure `renderInvoiceHtml(snapshot: InvoiceSnapshot): string` with localized escaped content, A4 print CSS, readable table headers, no navigation, third-party resources, or management links. Each customer server route calls `requireCustomerOrder(event, orderNumber)` before loading the snapshot, then returns `text/html; charset=utf-8` with `Cache-Control: no-store`, frame denial, and `Referrer-Policy: no-referrer`; unauthorized, cross-order, and missing-invoice behavior matches the PDF contract. Browser code never imports this renderer or invoice service.
- Produces `getInvoicePdf(orderId: string): Promise<Buffer>` and `getEmailPreview(emailId: string): Promise<AdminEmailPreview>` for Task 7 after its authorization checks.
- Produces `renderEmail(order, type, manageUrl, invoice?): EmailBodies` for all eight `EmailType` values in the order locale. Rendering is synchronous and pure so recovery can render inside its transaction.
- Produces `processInvoiceJob(jobId: string): Promise<void>`, `processEmailJob(jobId: string, transport?: MailTransport): Promise<void>`, and `runCleanup(now?: Date): Promise<void>`, plus `registerDocumentJobHandlers(): void` for Task 9.

- [ ] **Step 1: Implement immutable invoice issue and line snapshots**

On the first paid transition, create the unique order invoice using immutable order snapshots for customer, billing, delivery, items, totals, stored VAT payer and rate, payment reference, and locale; never reload catalogue prices or mutate those order values. At issuance, read the configured seller legal name, registered address, company ID and email, VAT ID, and applicable non-VAT-payer wording and copy them into `supplier_snapshot_json`. Include product and shipping tax lines from `calculateTaxLines` and taxable supply and issue dates. Allocate sequential numbers transactionally. Later catalogue, order, seller, or VAT-configuration changes never alter an issued invoice; restrict later writes to artifact status, path, and safe failure metadata.

- [ ] **Step 2: Generate matching printable and PDF artifacts**

Use `pdf-lib`, fontkit, and the copied Noto Sans font for Czech diacritics. Generate PDF before atomically marking the artifact ready and queueing `payment_received` with dedupe key `email:{orderId}:payment_received:{invoiceId}`. Store PDFs outside `public`, validate magic bytes and size, and leave the issued database invoice available with honest pending or failed artifact state on font or generation failure. HTML, PDF, and email attachment must read the same issued snapshot.

- [ ] **Step 3: Implement localized HTML and plain-text email**

Implement the complete automatic matrix with escaped interpolation, configured `APP_ORIGIN`, plain text, simple brand HTML, and no tracking pixels, remote images, marketing inserts, or middle-dot characters. Every needed link is minted with the current generation in the same transaction as body creation. Reuse the existing email row and body on worker retry. Store envelope from, display from, reply-to, provider message ID, attempts, timestamps, and safe errors; never put raw tokens in job payloads or logs.

- [ ] **Step 4: Implement durable SMTP attempts and generic recovery**

Use bounded SMTP timeouts and ordinary-job exponential retry capped at eight attempts with no order-state rollback. Manual resend creates a separate audited email row and job using current issued artifacts. Recovery always returns 202 `{ "accepted": true }`; on an exact normalized match, one `transaction` calls `rotateOrderToken(executor, orderId, 'recovery')`, renders `tracking_link` with that returned URL, and passes `rendered` to `queueEmail` for the stored order email. Thus revocation, replacement hash, protected email body, and job commit or roll back together. Apply route and per-email rate limits and `Retry-After` without enumeration.

- [ ] **Step 5: Verify invoice sequence, immutability, and failure states**

Issue two paid invoices concurrently and assert unique sequential numbers and exactly one invoice per order. Change catalogue and seller configuration after order creation but before issue and assert customer, items, totals, and stored tax arithmetic come from the order while supplier identity comes from issuance-time configuration. Change seller configuration again after issue and assert the stored snapshot, customer HTML, PDF text, and email attachment remain identical; Task 7 later applies the same immutability assertion to admin HTML. Attempt snapshot update or deletion and expect rejection while artifact retry remains possible. Remove the font or force PDF failure and expect `artifactStatus: failed`, protected HTML still available from the issued snapshot, no payment email, a persisted safe error, and successful retry without a new invoice number.

- [ ] **Step 6: Verify all emails, token rotation, and SMTP failure**

Render all eight types in both locales and assert required content, HTML escaping, plain-text equivalents, current management generation, no token in job payloads, and no forbidden punctuation. Inject SMTP failure before send and after provider acceptance; assert durable attempts, safe error visibility, unchanged paid and shipment states, and retry of the same email ID without another automatic row or token. Drive eight transient failures and assert terminal `failed` with no ninth SMTP call or scheduled retry. Recover a link and assert generic responses for matching and unknown pairs, revoked old rows, denied old cookies, and a working new link.

- [ ] **Step 7: Verify protected PDF and retention behavior**

Request both localized HTML routes and the public PDF with matching, missing, cross-order, admin-only, and revoked cookies and assert the documented 200, 401, 403, 404, 409, or 503 behavior with correct content types, frame denial, and no-store headers. Assert HTML contains the complete issued supplier, customer, delivery, and tax-line snapshot but no token, note, `pdfPath`, third-party resource, or server-module browser import. Assert a PDF error never returns JSON labelled as PDF. Run cleanup against expired idempotency rows, 90-day IP hashes and email bodies, and expired sessions; retain order, invoice, audit metadata, and statutory records.

- [ ] **Step 8: Commit documents and communication**

```bash
git add drizzle/0001_invoice_immutability.sql server/assets/fonts server/services/invoices.ts server/services/invoiceHtml.ts server/services/invoicePdf.ts server/services/emailTemplates.ts server/services/email.ts server/services/documentJobs.ts server/api/public/orders/recover.post.ts server/api/public/orders/'[orderNumber]'/invoice.pdf.get.ts server/routes/orders server/routes/en/orders
git commit -m "feat: add immutable invoices and transactional email"
```

### Task 7: Allowlisted Admin Authentication and Order Operations

**Files:**
- Create: `server/services/adminAuth.ts`, `server/services/adminOrders.ts`, `server/services/adminAudit.ts`
- Create: `server/api/admin/auth/google.post.ts`, `server/api/admin/auth/logout.post.ts`, `server/api/admin/session.get.ts`
- Create: `server/api/admin/orders/index.get.ts`, `server/api/admin/orders/[id]/index.get.ts`, `server/api/admin/orders/[id]/notes.post.ts`, `server/api/admin/orders/[id]/emails.post.ts`
- Create: `server/api/admin/orders/[id]/actions/mark-paid.post.ts`, `server/api/admin/orders/[id]/actions/create-packet.post.ts`, `server/api/admin/orders/[id]/actions/reconcile-packet.post.ts`, `server/api/admin/orders/[id]/actions/sync-packet.post.ts`, `server/api/admin/orders/[id]/actions/mark-shipped.post.ts`, `server/api/admin/orders/[id]/actions/cancel.post.ts`, `server/api/admin/orders/[id]/actions/refund.post.ts`, `server/api/admin/orders/[id]/actions/revoke-access.post.ts`
- Create: `server/api/admin/orders/[id]/invoice.pdf.get.ts`, `server/api/admin/orders/[id]/label.pdf.get.ts`, `server/api/admin/emails/[id].get.ts`, `server/api/admin/delivery/packeta/refresh.post.ts`
- Create: `server/routes/admin/orders/[id]/invoice.get.ts`
- Create: `app/pages/admin/login.vue`, `app/pages/admin/index.vue`, `app/pages/admin/orders/index.vue`, `app/pages/admin/orders/[id]/index.vue`, `app/pages/admin/emails/[id].vue`
- Create: `app/components/admin/OrderQueue.vue`, `app/components/admin/OrderActions.vue`, `app/components/admin/AuditTimeline.vue`, `app/components/admin/EmailPreview.vue`, `app/components/admin/ConfirmActionDialog.vue`
- Create: `app/composables/useAdminAuth.ts`, `app/composables/useAdminOrders.ts`

**Interfaces:**
- Consumes Task 3 order transitions and access revocation, Task 5 packet actions and labels, Task 6 invoice and email reads, and Task 1 queue and security helpers.
- Produces `requireAdmin(event): Promise<AdminContext>`, `requireAdminMutation(event): Promise<AdminContext>`, and `getAdminOrder(id: string): Promise<AdminOrderDetail>`. `requireAdminMutation` requires the session cookie, an `X-CSRF-Token` HMAC derived from the server session ID and purpose, and an Origin exactly matching `APP_ORIGIN`.
- Every order action and note accepts `version`; resend accepts `{ version, type }`; all return the full updated detail. Feed refresh accepts `{}`. Stale versions and invalid transitions return 409 with stable codes.
- `AdminContext` contains normalized `email`, `name`, session ID, CSRF context, idle expiry, and absolute expiry, never a Google token. For every create or reconcile action, Task 7 constructs `AdminActor = { actorType: 'admin', actorId: admin.email }` from the `requireAdminMutation` result and calls the Task 5 mutation inside `transaction(tx => ...)` with `executor: tx` and the request's current version. Task 5 owns the single atomic audit event.
- Task 7's `server/routes/admin/orders/[id]/invoice.get.ts` calls `requireAdmin`, loads `getIssuedInvoiceByOrder` only after authorization, and returns Task 6 `renderInvoiceHtml(snapshot)` with `text/html; charset=utf-8`, private no-store, frame-denial, and no-referrer headers. It catches unauthenticated HTML access as 302 to `/admin/login`, returns 403 for authenticated forbidden access and 404 for a missing order or invoice, and never accepts a customer cookie or exposes the snapshot to a browser data endpoint.

- [ ] **Step 1: Implement private Google verification and database sessions**

Request only `openid`, `email`, and `profile` in the separate admin browser flow. Server-side token-info verification must check TLS response, audience, expiry, verified email, identity, and exact normalized allowlist membership, retrieving userinfo when needed. Discard the Google token immediately. Store only a random session-ID hash and CSRF context, issue the signed Strict host cookie, and enforce 8-hour idle, 12-hour absolute, logout, allowlist removal, and current or previous signing-secret rotation.

- [ ] **Step 2: Implement the stable order queue and complete detail**

Support all defined statuses plus `exceptions`, newest-first stable cursor pagination, and limit 50 maximum without `q`. Return the exact list and detail shapes, including snapshots, shipment health, email health, notes, legal consent, payment, invoice, and allowlisted audit data. Never expose management tokens, session hashes, upstream credentials, Google tokens, full payloads, or raw unsafe errors.

- [ ] **Step 3: Implement versioned order actions and audit**

Mark paid only from awaiting payment and queue `invoice:{orderId}`. Create or reconcile packets through Task 5 with the executor and `AdminActor` contract above. Sync, hand over, cancel, refund, revoke access, add immutable notes, and resend email only in legal states. Cancellation before handover waits for Packeta confirmation when a packet is active; refund records an external financial action only. Call Task 3 `transitionOrder` with the same transaction executor and admin actor for immediate cancellation and refund so their automatic email rows, jobs, order events, and versions are atomic. Active-packet cancellation does not queue email before upstream confirmation. Every mutation checks version, Origin, CSRF, and session, increments versions once, and appends actor, timestamp, and allowlisted data. Destructive confirmations name the order and consequence.

- [ ] **Step 4: Build responsive admin pages and protected artifacts**

Build login, redirecting index, dense queue tabs, detail panels, dialogs, conflict messaging, retryable failures, and audit timeline. Link the admin invoice action to the protected server HTML route and add sandboxed email preview with metadata, plain text, attempts, and safe errors. The server HTML invoice requires an issued invoice and uses the exact authorization, content-type, no-store, frame-denial, and error contract above. Customer and admin cookies are never interchangeable. Admin pages are noindex.

- [ ] **Step 5: Verify admin authentication and mutation protections**

Reject non-allowlisted email, incorrect audience, expired or unverified Google token, forged session, idle and absolute expiry, removed allowlist entry, missing or incorrect CSRF, cross-origin mutation, and replay after logout. Assert no Google token reaches database, cookie, log, or response. Verify rate limit 10 per 15 minutes with `Retry-After` and generic safe failures.

- [ ] **Step 6: Exercise every admin action and conflict**

With an authorized test administrator and controlled upstreams, filter without search, paginate stably, mark paid, receive invoice, create and reconcile packets, sync, download the correct label, mark shipped, cancel when legal, record refund, revoke customer access, add a note, and resend every permitted email type. Assert each audit event's `actorId` equals the authorized normalized email and each response contains the full updated detail. For immediate cancellation and refund, inspect exactly one localized automatic `order_cancelled` or `order_refunded` email row and job with key `email:{orderId}:{emailType}:{eventId}`, linked to the same versioned event and actor. A repeated stale action returns 409 with no second email; active-packet cancellation queues none until Packeta confirmation, which produces exactly one. Submit one stale version for every action and note and expect 409 with no partial side effect. Verify failed Packeta and SMTP states remain visible and retryable.

- [ ] **Step 7: Verify HTML, PDF, preview, and responsive accessibility**

Assert customer cookies cannot open admin HTML or PDF, admin cookies cannot open customer HTML or PDF, unauthenticated admin HTML redirects, and PDFs require authorization before file reads. Compare authorized customer and admin HTML against the same `InvoiceSnapshot`, including after later seller configuration changes, and assert no `pdfPath`, token, note, or browser server-service import appears. Attempt private-path traversal and invalid stored PDF content and expect safe failure. Exercise keyboard-only queue, detail, dialogs, invoice printing, and sandboxed preview at 320 px, desktop, and 200 percent zoom. Assert focus restoration, textual statuses, labelled mobile cards retaining header associations, and no raw upstream or HTML-script execution.

- [ ] **Step 8: Commit administration**

```bash
git add server/api/admin server/routes/admin server/services/adminAuth.ts server/services/adminOrders.ts server/services/adminAudit.ts app/pages/admin app/components/admin app/composables/useAdminAuth.ts app/composables/useAdminOrders.ts
git commit -m "feat: add secure order administration"
```

### Task 8: Czech and English Legal Content

**Files:**
- Modify: `app/pages/privacy-policy.vue`
- Create: `app/pages/terms.vue`, `app/pages/en/terms.vue`, `app/pages/en/privacy-policy.vue`
- Create: `app/content/legal/terms.cs.ts`, `app/content/legal/terms.en.ts`, `app/content/legal/privacy.cs.ts`, `app/content/legal/privacy.en.ts`, `app/content/legal/index.ts`

**Interfaces:**
- Consumes Task 2 shell and locale APIs, Task 1 isomorphic `LEGAL_VERSIONS`, and non-secret seller presentation configuration. `terms.cs.ts` and `terms.en.ts` set `version: LEGAL_VERSIONS.terms`; privacy modules set `version: LEGAL_VERSIONS.privacy`. No content file duplicates a version literal or imports server configuration.
- Produces `LegalDocument = { version: string, title: string, description: string, sections: Array<{ id: string, heading: string, paragraphs: string[], bullets?: string[] }> }` and `getLegalDocument(kind: 'terms' | 'privacy', locale: Locale): LegalDocument`.
- Task 1 startup owns `requireLegalVersionConfiguration`; Task 3 order creation compares request versions with its returned pair. Task 8 only consumes the shared constants and exercises those already-merged contracts, so no startup or order file falls inside its scope.

- [ ] **Step 1: Write terms matching the implemented service**

Cover all eight spec section 17 groups in both languages: configured seller identity and contact, product and contract formation, CZK gross prices and shipping, VAT treatment, no-card placeholder flow, Packeta delivery and risk, 14-day withdrawal with model form and no false personalization exception, two-year conformity framework, complaints, Czech Trade Inspection Authority dispute information without an obsolete EU platform link, liability, intellectual property, Czech law, mandatory consumer rights, support, and versioning. Use non-guaranteed delivery estimates unless legally binding.

- [ ] **Step 2: Replace obsolete privacy and storage disclosures**

Describe actual Node hosting, SQLite processing, Packeta, SMTP provider, optional Google prefill, separate admin Google verification, essential order and admin cookies, cart and locale local storage, tokenless checkout session storage, legal bases, retention, international transfers, access and correction, deletion where lawful, breach response, GDPR rights, and supervisory contact. State 90-day IP-hash and email-body retention defaults, statutory order and invoice retention, no analytics or advertising cookies, and separate consent for future nonessential services.

- [ ] **Step 3: Verify legal rendering and version snapshots**

Open both terms and privacy routes in both locales and assert the configured legal identity, canonical and hreflang metadata, working withdrawal form, support contact, keyboard-readable headings, 320 px layout, and no obsolete mail-client checkout claims. Assert each document version is identical to its `LEGAL_VERSIONS` constant and no content module contains a separate version literal. Create an order and inspect stored versions and timestamp. Against a correctly configured server, submit a stale request version and expect `legal_version_mismatch` with no new order while the old order retains its accepted snapshots. Separately start with configured and shared versions mismatched and expect Task 1's safe fail-closed startup result. Confirm no U+00B7 or U+22C5 in source or rendered content.

- [ ] **Step 4: Record launch review gate and commit legal content**

Mark qualified Czech legal review and accounting review as required production approval checks in the release handoff. Do not infer a VAT ID or claim that review has occurred.

- [ ] **Step 5: Commit legal content**

```bash
git add app/pages/privacy-policy.vue app/pages/terms.vue app/pages/en/terms.vue app/pages/en/privacy-policy.vue app/content/legal
git commit -m "feat: publish bilingual ecommerce legal content"
```

### Task 9: Worker Composition, Deployment, and Integrated Release Verification

**Files:**
- Modify: `.github/workflows/deploy.yml`
- Create: `server/plugins/worker.ts`, `Dockerfile`, `.dockerignore`

**Interfaces:**
- Consumes `registerPacketaJobHandlers`, `startPacketaSchedules`, and `registerDocumentJobHandlers`.
- `server/plugins/worker.ts` registers all handlers, starts exactly one scheduler, recovers expired leases, and stops cleanly on shutdown. Static preview never starts it.
- The production image runs `.output/server/index.mjs` on Node 22 after an externally controlled backup and migration step. Persistent `DATABASE_PATH` and `STORAGE_PATH` are mounted outside the image and public directory.

- [ ] **Step 1: Compose the single worker and production image**

Start one lease-based loop with jitter, ordinary retry scheduling, Packeta-specific recovery, feed and polling schedules, cleanup, and graceful shutdown. Ensure additional web replicas cannot start another scheduler without a reviewed database architecture change. Build a minimal Node 22 production image from the lockfile with non-root least-privilege execution and private artifact paths. Keep migration and backup as controlled release steps rather than an unguarded container startup side effect.

- [ ] **Step 2: Update CI and static-only GitHub Pages deployment**

Run `npm ci`, full `npm run build`, and preview `npm run generate` for implementation changes. Upload only the preview `.output/public` to Pages. Pass only the public Google client ID to that build. Keep production Node deployment, persistent volumes, TLS proxy, HSTS, Google authorized origins, SMTP DNS, Packeta sender settings, encrypted backups, monitoring, and secret-store configuration as explicit deployment checks.

- [ ] **Step 3: Run clean builds and artifact inspection**

From a clean checkout run:

```bash
npm ci
npm run build
npm run generate
npm audit --audit-level=high
git status --short
```

Expect both builds to succeed, no release-blocking audit finding, and no generated tracked files. Inspect `.output/public` for private configuration names and values and assert no database, logs, invoice PDFs, labels, `.env`, or server-only modules are present. Request `/api/health` on Node and assert exactly status, version, and time with no configuration details.

- [ ] **Step 4: Run source, punctuation, search, and preview gates**

Run `git grep -nP '[\x{00B7}\x{22C5}]'` and expect no match. Inspect Czech and English pages, all eight HTML and plain-text emails, printable invoices, and extracted PDF text for equivalent separators. Assert no search route or control and no `q` schema or query parameter. Open static `/`, `/en`, cart, checkout explainer, terms, and privacy; assert the dated catalogue and local cart work while quote, order, tracking, invoice, and admin operations show only the localized server-only notice, with no mailto fallback or fabricated confirmation.

- [ ] **Step 5: Exercise the complete API and customer acceptance matrix**

Against the built Node server, exercise every public route with success and documented 400, 401, 403, 404, 409, 422, 429, and 503 cases. Verify integer totals, stale price handling, legal snapshots, idempotent replay, generic recovery, token removal, revocation races, session expiry, Origin checks, no-store headers, rate limits, and redaction. In both locales and all enabled test countries, complete box, branch, and home guest orders; verify cart persistence, optional editable Google prefill, payment pending, manual payment, localized email, customer HTML invoice, admin HTML invoice, and valid Czech-character PDF. Assert order number alone, cross-order cookies, revoked links, logged-out sessions, and cross-role cookies cannot read protected artifacts.

- [ ] **Step 6: Exercise admin, accessibility, and injection defenses**

Complete every Task 7 action with an allowlisted test account and inspect the audit trail. Reject non-allowlisted and wrong-audience Google tokens, CSRF and Origin failures, stale versions, and unauthorized file reads. Send oversized payloads, unknown properties, HTML and XML injection, malicious feed fields, path traversal, forged cookies, and invalid PDF signatures; expect bounded safe errors and no script execution or data disclosure. Run keyboard-only configurator, cart, checkout, language switch, dialogs, admin, recovery, and invoice printing. Verify visible focus at 3:1 or better, 44 px practical targets, error-focus movement, reduced motion, no traps, 320 px and desktop layouts, 200 percent zoom, accessible names, one H1, and mobile tables as labelled cards.

- [ ] **Step 7: Repeat integrated failure and restart scenarios**

Using only Packeta non-production or an authorized test double and a controlled SMTP inbox, repeat Task 5 timeout, post-acceptance crash, late lease-expired success, local-write failure, found and not-found reconciliation, pre-dispatch restart, and ordinary-job restart checks through the composed worker. Assert no live parcels, no duplicate creation, no stale-worker writes, and correct audit and versions. Simulate SMTP and Packeta read failures and assert durable retry, visible safe failure, no order rollback, no duplicate automatic email rows, and no packet duplication. Inspect both languages, HTML and plain text, attachments, secure links, and SPF, DKIM, and DMARC results in the controlled inbox.

- [ ] **Step 8: Verify operations, launch approvals, and rollback**

Create a consistent database and artifact backup, restore into an empty controlled location, run SQLite `integrity_check`, open a restored order and invoice, and compare counts and totals. Restart Node and verify persistence and one scheduler. Document the executed release commands and approvals in the deployment handoff: owner-confirmed prices, shipping, measured weights, seller and tax settings, payment instructions, enabled countries and carriers, Czech legal and accounting review, DNS and TLS, Google origins, SMTP authentication results, Packeta test approval, and backup restore. Deploy by lockfile build, backup, migration, restart, health check, and a small admin read flow. Roll back application and migrations together using the backup-compatible release. Any high-severity finding blocks launch.

- [ ] **Step 9: Commit integration and complete the tower delivery**

```bash
git add .github/workflows/deploy.yml Dockerfile .dockerignore server/plugins/worker.ts
git commit -m "feat: add production worker and release integration"
```

After independent whole-branch review passes, inspect `git status`, confirm only intended source changes, merge in the wave order above, rerun Steps 3-8 on the merged result, and push the reviewed source branch to GitHub. Transfer credential values only through the private deployment secret store.
