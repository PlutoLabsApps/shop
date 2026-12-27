# Ecommerce expansion design

Date: 2026-12-27
Status: Approved direction for implementation planning
Product: Sololit shop, operated by Pluto Labs s.r.o.

## 1. Intent

Turn the existing interactive Alcantara MacBook sticker configurator into a small, complete ecommerce shop. A customer must be able to configure one or more items, keep them in a cart, choose Packeta pickup or home delivery, submit a priced order without an online payment integration, receive automatic transactional email, and follow the order through delivery. Authorized staff must be able to administer orders, packets, invoices, and email delivery from the same application.

Czech is the default storefront language and English is an equal, selectable alternative. The shop will not have product, order, or pickup-point text search.

This document records design decisions and assumptions. It does not record any credential value. Credentials already supplied through a private channel must be transferred only into the deployment secret store.

## 2. Current architecture

The repository currently has:

- Nuxt 4.2.2, Vue 3.5, Vue Router, and Three.js, with no test framework or server application code.
- `ssr: false` and prerendered routes for `/`, `/checkout`, `/login`, and `/privacy-policy`, suitable for static GitHub Pages hosting.
- A client-only Three.js configurator at `/`. It supports one MacBook layout and five Alcantara colours, with the layout selector currently disabled.
- A single in-memory selection in `useShop`. Browser prices are CZK 599 list and CZK 299.50 sale for every colour except sand, which remains CZK 599.
- Optional Google Identity Services sign-in. Its access token, profile, and address or phone prefill data remain in browser `sessionStorage`.
- A checkout that validates contact and address fields locally and constructs a `mailto:` draft. It does not persist an order, calculate delivery, take payment, issue an invoice, or send automatic email.
- Static privacy content describing that mail-client workflow. That content must be updated when the server workflow is implemented.
- Existing middle-dot punctuation in product summaries. All middle-dot characters must be removed as part of implementation.

The new server flow is therefore a replacement for the email-draft checkout, not an additional way to submit the same order.

## 3. Goals, non-goals, and failure conditions

### Goals

1. Preserve the interactive configurator and add repeatable add-to-cart, cart editing, checkout, confirmation, and tracking flows.
2. Make the server authoritative for catalogue availability, prices, shipping rates, tax arithmetic, order totals, and state transitions.
3. Persist orders and their historical snapshots across reloads and server restarts.
4. Support Packeta Z-Box, Packeta pickup branch, and Packeta home-address delivery without exposing Packeta credentials to browser code.
5. Provide a deliberately non-charging payment-provider placeholder with a clean future provider boundary.
6. Generate sequential, immutable invoices after payment is recorded, with printable HTML and protected PDF downloads.
7. Send reliable, logged Czech or English transactional email through SMTP.
8. Provide Google-verified, allowlisted admin authentication and a usable order administration interface.
9. Publish Czech and English legal and storefront content with consistent responsive and accessible UI.
10. Retain static generation as a visibly limited preview while deploying full functionality on an integrated Nuxt/Nitro Node server.

### Non-goals

- A search page, search icon, search query API, full-text order search, or pickup-point text search.
- Customer accounts, passwords, saved customer profiles, or cross-device carts.
- Real card collection, card storage, a payment webhook, cash on delivery, or a simulated successful card payment.
- Multi-currency pricing, subscription products, discount codes, loyalty features, marketing email, related-product recommendations, or product reviews.
- A product catalogue CMS, bulk warehouse management, shipping manifest generation, return merchandise automation, credit notes, or accounting-system synchronization.
- Multiple storefronts, multiple warehouses, multi-region active-active deployment, or horizontal Node replicas sharing SQLite.
- A promise to ship to every EU country at initial launch. Country availability is explicitly configured.
- Treating the static preview as a functioning production checkout.

### Failure conditions

The work is not acceptable if browser-supplied prices are trusted, a refresh loses an order, admin data is reachable by order number alone, Packeta secrets appear in client output, an email failure rolls back a valid order, retries create duplicate packets, the placeholder implies that money was charged, or the static build appears to accept orders.

## 4. Decisions and assumptions

### Decisions

| Area | Decision |
| --- | --- |
| Runtime | Nuxt with SSR enabled and the Nitro `node-server` preset for the full deployment. Three.js remains client-only. |
| Persistence | SQLite in WAL mode on a persistent volume, accessed through Drizzle ORM with `better-sqlite3` and checked-in migrations. One Node process and one background worker loop use the same database. |
| Validation | Zod schemas at every server API boundary, with shared TypeScript API types. |
| Money | Integer minor units in CZK throughout storage and JSON APIs. No floating-point money arithmetic. |
| Cart | Versioned local storage containing only variant IDs and quantities. Every display quote and final order is priced by the server. |
| Locale | Czech at unprefixed URLs, English below `/en`. Czech is the default; explicit language selection is persisted locally. |
| Payment | `placeholder` provider only. The order is `awaiting_payment` until staff record an external payment. No card form is shown. |
| Shipping | Packeta box, branch, and home delivery. Initial country allowlist is Czechia and Slovakia. No free-shipping threshold. |
| Customer access | A high-entropy management link is exchanged for a signed, HttpOnly, order-scoped session cookie. Order number alone grants no access. |
| Admin access | Server-side Google access-token verification, exact email allowlist, and a signed, database-backed, HttpOnly, SameSite Strict session cookie. |
| Background work | Persistent database jobs for SMTP, invoice generation, Packeta creation, and status synchronization. Delivery is at least once with idempotent application effects. |
| Invoice | Issued automatically when an order first becomes paid. Issued invoice snapshots are immutable. Before payment there is only an order confirmation, not a tax invoice. |
| Email | Transactional SMTP only, with HTML and plain-text bodies, durable attempts, admin previews, and manual resend. |
| Delivery selection | Accessible list with optional browser-geolocation sorting. Country and type filters are allowed; text search is not. No third-party map is required. |
| Static preview | Configurator, local cart, legal content, and catalogue preview may work. Quote, checkout, tracking, invoice download, and admin functions are disabled with a clear preview notice. |
| Testing | No new test files. Verification uses the production build, direct API exercises, database inspection, and real browser flows. |

### Assumptions requiring owner confirmation before production launch

These values are implementation defaults, not verified business or tax facts:

- Existing product prices are preserved: list CZK 599, sale CZK 299.50 for silver, charcoal, pearl, and burgundy, and CZK 599 for sand. Only MacBook Air 13 M2 is enabled initially; other model IDs remain unavailable until their geometry and fulfilment are ready.
- Initial gross shipping prices are CZK 79 for Z-Box, CZK 89 for a pickup branch, and CZK 119 for home delivery. They are deployment configuration and can differ by country. There is no free-shipping threshold.
- Czechia and Slovakia are the initial destination countries. A country and carrier may be enabled only after Packeta account support, address validation, shipping price, legal, and tax behavior are checked.
- Prices are consumer-facing gross amounts. `COMPANY_VAT_PAYER` and the applicable VAT rate must be configured from accounting advice. No VAT identification number is inferred or invented.
- Registry research identifies the seller as Pluto Labs s.r.o., IČO 22573968, registered office Římská 1240/39, 120 00 Praha 2. The production legal pages must use the configured legal identity and receive Czech legal and accounting review.
- A manually recorded bank transfer or other external payment is acceptable while the processor is a placeholder. Payment instructions must be supplied in both languages before checkout is enabled.
- Packeta supplies separate feed and REST/XML credentials, a sender indication, enabled home-delivery carriers, and an appropriate test or production environment. None of those values belongs in this document or source control.
- Transactional email can use the configured SMTP provider. SPF, DKIM, and DMARC are managed in DNS outside this repository.
- Initial catalogue weight is configured per variant, with a conservative positive default parcel weight. The owner must replace that assumption with measured shipping weight.

## 5. Architecture approaches

| Approach | Benefits | Limitations | Decision |
| --- | --- | --- | --- |
| Static only | Keeps GitHub Pages deployment simple and has no database to operate. | Cannot conceal Packeta or SMTP credentials, verify admin tokens privately, persist orders safely, issue controlled invoices, or run reliable jobs. A third-party form service would only move parts of the problem elsewhere. | Reject for full functionality; retain as limited preview. |
| Separate backend | Clear service boundary and independent backend scaling or language choice. | Adds a second deployment, CORS and cookie complexity, another API/auth boundary, duplicated configuration, and more operational work for a small shop. | Reject for this scope. |
| Integrated Nuxt/Nitro Node server | One Nuxt application, same-origin browser APIs, private Nitro handlers, shared schemas, one deployment, and straightforward SSR legal and storefront pages. | Requires persistent Node hosting, a volume, migrations, backups, and a single-writer deployment. Static hosting cannot run it. | Select. It is the smallest architecture that satisfies every required capability. |

The selected topology is:

```text
Browser
  Nuxt pages and client-only Three.js viewer
  Same-origin JSON fetches
        |
Nitro Node server
  Public handlers       Admin handlers       Worker scheduler
  Pricing service       Google verifier      SMTP sender
  Order service         Session service      Invoice generator
  Packeta feed proxy    Authorization       Packeta synchronizer
        |                     |                     |
        +---------------------+---------------------+
                              |
                    SQLite + private file storage
                              |
             Packeta feeds and REST/XML API, Google, SMTP
```

Nitro server code is divided into `api` handlers and server-only services for catalogue, pricing, orders, access sessions, admin sessions, Packeta, invoices, email, and jobs. Browser modules never import server services. Runtime private configuration is accessed only in server code.

## 6. Application and UX specification

### Shared storefront shell

Use the existing typography, neutral surfaces, colour swatches, rounded control cards, primary button treatment, and spacious configurator presentation. Extend them into shared tokens for page width, spacing, focus rings, muted text, danger, warning, success, form controls, badges, tables, and dialogs. Every shop page has the same brand link, cart link with item count, language switch, and footer links to terms and privacy. Admin uses the same tokens with a denser operational layout.

All flows support mobile widths from 320 px, desktop, keyboard navigation, reduced motion, and text zoom to 200 percent. Loading indicators preserve layout. Buttons show progress and prevent double submission. Errors appear next to the relevant field and in an accessible summary. Server error codes drive localized messages; raw upstream messages never reach the customer.

### Routes and page behavior

| Czech route | English route | Behavior |
| --- | --- | --- |
| `/` | `/en` | Existing configurator, localized controls, price from catalogue API, Add to cart and Buy now. Add to cart keeps the customer on the viewer and announces success. Buy now adds or updates the item and opens `/cart`. |
| `/cart` | `/en/cart` | Server-priced line items, quantity stepper, remove, subtotal, and checkout CTA. Persist across reloads. Delivery and total are calculated at checkout. |
| `/checkout` | `/en/checkout` | Three labelled steps: contact and billing, delivery, review and payment placeholder. Optional Google prefill remains available and editable. Guest checkout is the default. |
| `/orders/[orderNumber]` | `/en/orders/[orderNumber]` | Confirmation and tracking. Shows payment state, order lines, delivery snapshot, timeline, management-link expiry guidance, and invoice link when issued. |
| `/orders/[orderNumber]/invoice` | `/en/orders/[orderNumber]/invoice` | Protected printable HTML invoice using the issued snapshot. Provides PDF download. |
| `/track` | `/en/track` | Recovery form for order number and email. Always returns a generic response and emails a fresh management link only when they match. |
| `/terms` | `/en/terms` | Czech and English terms for the configured seller and current checkout process. |
| `/privacy-policy` | `/en/privacy-policy` | Updated GDPR, storage, processor, retention, hosting, and admin-cookie disclosures. |
| `/admin/login` | same | Google admin sign-in. No customer Google session is reused as proof of admin access. |
| `/admin` | same | Redirect to `/admin/orders` when authenticated. |
| `/admin/orders` | same | Paginated queue with status tabs and date ordering. There is no free-text order search. |
| `/admin/orders/[id]` | same | Full order, payment, recipient, delivery, invoice, packet, timeline, and email panels with explicit actions. |
| `/admin/orders/[id]/invoice` | same | Admin-only printable HTML invoice. Requires a valid admin session and an issued invoice for this order. |
| `/admin/emails/[id]` | same | Protected metadata, plain-text body, delivery attempts, and sandboxed HTML preview. Resend creates a new audited attempt. |

The legacy `/login` route redirects to `/checkout`, and `/en/login` redirects to `/en/checkout`; Google prefill is a checkout option rather than a required separate step. There is no `/search` route and no search query parameter on any endpoint.

### Configurator and cart

- The server catalogue supplies product and variant labels, swatch keys, list and current unit prices, availability, and maximum quantity. The viewer maps those IDs to its existing model and colour settings.
- The enabled model and colour combinations share one product but have distinct variant IDs. Disabled or unknown variants cannot be ordered.
- The local cart key is `plutolabs.cart.v1`. Its shape is `{ "version": 1, "items": [{ "variantId": "uuid", "quantity": 1 }] }`. It contains no price, personal data, Google token, or order-management token.
- Maximum quantity is 10 per variant and 20 total items per cart. Values are integers. Storage parse failures reset only the invalid cart and show a non-blocking explanation.
- Cart badges count total quantity. Changing configuration does not silently merge different variants. Identical variants merge quantities up to the limit.
- Each quote response has a short-lived `quoteId` and `expiresAt`. Price changes between quote and checkout are shown before order creation. The final order handler reprices again and never trusts `quoteId` totals without reloading their source data.
- Empty, unavailable, stale, and over-limit states have explicit UI. Removing the last item returns a useful empty-cart state with a configurator CTA.

### Checkout

1. **Contact and billing:** email, mobile phone, first name, last name, optional company name, optional company ID, optional VAT ID, and billing address. Google can prefill only after an explicit action. No Google access token is sent to order endpoints.
2. **Delivery:** select box, branch, or home address. Pickup selection shows name, street, city, postal code, opening hours, wheelchair information, and stale-feed warning. Optional geolocation is requested only after the customer chooses nearest locations. Home delivery uses structured street, house number, optional address detail, city, postal code, and country.
3. **Review:** itemized product and shipping amounts, VAT treatment, grand total, delivery destination, payment-placeholder explanation, and required terms acceptance. Links open terms in a new tab without losing checkout data.
4. **Submission:** generate a random client idempotency key, submit once, and disable the CTA while pending. On success clear only the purchased cart and navigate to the management URL. On timeout retry with the same key.

Checkout form state may be kept in `sessionStorage` without tokens so a language switch or reload does not discard it. It is deleted after successful order creation. Sensitive address data is not written to analytics or logs; no analytics are planned.

### Payment placeholder

The only enabled payment method ID is `placeholder`. Its UI says that no online payment will be taken, the order will be submitted, and configured payment instructions will arrive by email. It never asks for card details and never displays a paid state by itself.

The server interface is:

```ts
interface PaymentProvider {
  readonly id: 'placeholder'
  createOrderPayment(input: {
    orderId: string
    amountMinor: number
    currency: 'CZK'
  }): Promise<{ status: 'pending', providerReference: null }>
}
```

A future provider gets new methods and signed webhook handlers without changing order pricing or customer identity. Manual payment reconciliation is an admin action, with an optional reference and timestamp. Refund recording is also manual and does not claim to move money.

### Confirmation and customer tracking

A successful response creates the order, sets an order-scoped session, and returns a secure management URL. Confirmation states both `Order received` and `Payment pending` when applicable. The timeline distinguishes shop events from Packeta events. Raw Packeta text is mapped to localized status labels; upstream detail is available only in admin when safe.

Each management link contains a new 256-bit random token. Only its SHA-256 hash is stored, so order confirmation, later automatic emails, and recovery each mint their own token without retaining raw tokens in jobs. Tokens expire after 90 days. Every token row stores the `token_version` current when it was minted. Minting reads the order generation and inserts the hashed token in the same SQLite write transaction, so concurrent revocation either revokes that new row or causes minting to use the new generation. Orders start at token version 1.

Opening any active link exchanges it for a signed order cookie and removes the token from the visible URL with `history.replaceState`. The `__Host-pluto_order` cookie is `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`, has no Domain, and lasts seven days. It contains only order ID, token version, issue time, and expiry; opening another order replaces it. Every cookie-authorized request rechecks the cookie generation against the order's current generation.

Order pages load no third-party scripts and use `Referrer-Policy: no-referrer`. Staff revocation and lost-link recovery each use one transaction to increment the order generation, set `revoked_at` on every existing token row, and only then mint a replacement in the recovery case. This invalidates earlier management links and cookies. Recovery sends the replacement only to the address already on the order.

### Admin order experience

The default queue is newest first with tabs for all, awaiting payment, paid, processing, shipped, delivered, exceptions, cancelled, returned, and refunded. Cursor pagination is stable. Columns are order number, created date, localized status, customer name, total, delivery method, and email health.

The order detail provides:

- Immutable customer, item, price, legal-consent, and delivery snapshots.
- Payment reference and Mark paid action for placeholder payments.
- Create packet, reconcile an unknown packet-creation outcome, synchronize status, retrieve label, mark handed over, and cancel actions when legal for the current state.
- Printable invoice and protected PDF after issue.
- Internal notes with author and timestamp.
- Email status, safe error summaries, and resend actions.
- An append-only audit timeline. Every mutation requires the current `version` for optimistic concurrency and displays conflicts instead of overwriting another admin's work.

Destructive actions require a confirmation dialog naming the order and consequence. A failed Packeta or SMTP action remains visible and retryable; it is not shown as success.

## 7. Localization and content

### Routing and translation

- Locale IDs are `cs` and `en`. The default is `cs`.
- Czech routes are unprefixed. English routes have `/en`; language switch maps the current route to its equivalent and preserves order number only, never management tokens or other sensitive query strings.
- Use route-specific message files or modules with typed keys. No user-facing string is hard-coded in a handler or component when a translation key is required.
- Set `<html lang>`, localized title and description, canonical URL, and `hreflang` links for `cs`, `en`, and `x-default`. Admin pages are `noindex` and need only the admin's selected locale.
- Persist explicit choice in `plutolabs.locale.v1`. Without a choice use Czech; browser language may offer a dismissible English suggestion but does not silently override the default.
- Format CZK with `Intl.NumberFormat('cs-CZ')` or `en-CZ`, preserving minor units. Dates use the active locale and `Europe/Prague` for business documents; database timestamps remain UTC ISO 8601.
- Store the order locale and render its automatic emails and invoice in that locale. Admin can preview either translation without changing the customer artifact.
- Translate Packeta method names and shop timeline labels through known codes. Preserve proper nouns such as Z-Box and Packeta.

### Middle-dot removal

Remove Unicode U+00B7 everywhere in tracked application source, content, and documentation, and also remove visually equivalent U+22C5 middle-dot punctuation. Replace product separators with a comma, line break, or separate styled element. Replace decorative separators in prices, metadata, breadcrumbs, emails, invoices, and legal text with accessible punctuation or CSS borders. Do not replace a middle dot with another dot-like decorative character.

Verification scans tracked text for both code points and inspects rendered Czech and English pages, HTML email, plain-text email, and PDF output. The final document and implementation must themselves pass this scan.

### Accessibility

Target WCAG 2.2 AA:

- Semantic landmarks, one clear H1, labelled steps, native buttons and inputs, persistent labels, and useful autocomplete attributes.
- Visible focus with at least 3:1 contrast, 44 by 44 CSS-pixel touch targets where practical, and no keyboard trap.
- Roving keyboard behavior for colour radios. Swatches have localized names and are not the only colour indicator.
- Focus moves to a new page heading, error summary, or confirmation heading. Dynamic cart and status updates use restrained live regions.
- Error text identifies the correction and links to the field. Required and optional states are textual.
- Status badges include text, not colour alone. Tables become labelled cards on small screens without losing header associations.
- The Three.js canvas has keyboard-accessible equivalent controls and a textual product description. Reduced-motion mode disables automatic rotation and nonessential transitions.
- Opening hours and delivery details are plain sanitized text. Dialogs restore focus to their trigger.

## 8. Pricing and order totals

All API amounts use `{ "amountMinor": 29950, "currency": "CZK" }` or integer fields explicitly ending in `Minor`. Display formatting happens only at the edge.

For each order item:

```text
line product gross = current unit gross minor x quantity
compare-at gross   = list unit gross minor x quantity
subtotal gross     = sum of line product gross
shipping gross     = configured method and destination rate
grand total gross  = subtotal gross + shipping gross
```

The list price is display-only comparison data, not an extra discount calculation. Quote, order, and invoice services use one shared line-rounding function. If VAT payer mode is enabled, each aggregated product line and the shipping line calculates net as `round(lineGross / (1 + vatRate))` and VAT as line gross minus line net, using the configured rate in basis points. Total VAT is the sum of those line VAT amounts. Otherwise net equals gross, VAT is zero, and invoices state the configured non-VAT-payer wording. The sum of line gross, net, and VAT values must exactly equal the corresponding order totals without a later rounding adjustment.

The order stores product, shipping, VAT, and grand-total snapshots. Later catalogue or configuration changes never alter an existing order. Packeta insurance value is derived from the stored grand total and formatted upstream as a decimal string only at the adapter boundary. Cash on delivery is omitted.

## 9. API conventions and shared data shapes

### Conventions

- Base path is `/api`. Requests and responses are UTF-8 JSON unless a PDF is explicitly named.
- JSON uses camelCase. IDs are UUID strings. Packeta IDs remain strings. Timestamps are UTC ISO 8601. Database timestamps may be integer milliseconds.
- Success uses the documented 200, 201, or 204 status. Errors use:

```ts
type ApiError = {
  error: {
    code: string
    message: string
    fields?: Record<string, string[]>
    requestId: string
  }
}
```

`message` is a safe generic development message; production UI localizes `code`. Validation returns 400 or 422, authentication 401, authorization 403, missing resources 404, version or idempotency conflict 409, rate limits 429, and unavailable upstream dependencies 503. PDF endpoints never return a JSON error with a PDF content type.

- Public and admin list responses use `{ "items": [], "nextCursor": null }`. Cursor is opaque and signed or otherwise validated.
- Mutation responses include the changed entity and its incremented `version` where applicable.
- Health is `GET /api/health`, returning `{ "status": "ok", "version": "string", "time": "ISO" }`. It exposes no configuration or dependency secrets.

### Shared types

```ts
type Locale = 'cs' | 'en'
type CountryCode = 'CZ' | 'SK'
type DeliveryMethod = 'packeta_box' | 'packeta_branch' | 'packeta_address'
type OrderStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'refunded'

type Money = { amountMinor: number, currency: 'CZK' }

type AddressInput = {
  street: string
  houseNumber: string
  addressLine2?: string
  city: string
  postalCode: string
  countryCode: CountryCode
}

type CustomerInput = {
  email: string
  phone: string
  firstName: string
  lastName: string
  companyName?: string
  companyId?: string
  vatId?: string
}

type CartItemInput = { variantId: string, quantity: number }

type EmailType =
  | 'order_confirmation'
  | 'payment_received'
  | 'shipment_shipped'
  | 'shipment_ready_for_pickup'
  | 'shipment_delivered'
  | 'order_cancelled'
  | 'order_refunded'
  | 'tracking_link'

type DeliveryInput = {
  method: DeliveryMethod
  countryCode: CountryCode
  pointId?: string
  address?: AddressInput
}

type PricedItem = {
  variantId: string
  productId: string
  modelId: string
  colourId: string
  name: string
  modelLabel: string
  colourLabel: string
  swatch: string
  quantity: number
  unitList: Money
  unitCurrent: Money
  lineTotal: Money
}

type PriceBreakdown = {
  subtotal: Money
  shipping: Money
  vat: Money
  total: Money
  vatRateBps: number
  vatPayer: boolean
}
```

`pointId` is required for box and branch and forbidden for home delivery. Its cached country must match `countryCode`. `address` is required for home delivery and its country must also match `countryCode`. Exactly one enabled home carrier is configured for each destination country, so the customer chooses a method rather than an opaque carrier ID. Billing address is always collected separately, with a UI option to copy a home-delivery address into it. Input strings are trimmed, names have bounded lengths, email is normalized, phone is normalized to E.164, and postal code is validated for the selected country. Receipt of unknown JSON properties is rejected.

## 10. Public API contracts

### Catalogue and quote

`GET /api/catalog?locale=cs`

Returns the active catalogue and enabled delivery methods. There are no search or arbitrary filter parameters.

```ts
type CatalogResponse = {
  products: Array<{
    id: string
    slug: 'alcantara-macbook-sticker'
    name: string
    description: string
    variants: Array<{
      id: string
      modelId: string
      modelLabel: string
      colourId: string
      colourLabel: string
      swatch: string
      available: boolean
      maxQuantity: number
      unitList: Money
      unitCurrent: Money
      weightGrams: number
    }>
  }>
  deliveryMethods: Array<{
    id: DeliveryMethod
    label: string
    countries: CountryCode[]
    priceByCountry: Partial<Record<CountryCode, Money>>
  }>
  limits: { maxQuantityPerVariant: 10, maxTotalItems: 20 }
}
```

`POST /api/cart/quote`

```ts
type QuoteRequest = {
  locale: Locale
  items: CartItemInput[]
  delivery?: DeliveryInput
}

type QuoteResponse = {
  quoteId: string
  expiresAt: string
  items: PricedItem[]
  subtotal: Money
  delivery: null | {
    method: DeliveryMethod
    label: string
    destinationLabel: string
  }
  totals: PriceBreakdown | null
  warnings: Array<{ code: 'price_changed' | 'availability_changed' | 'feed_stale' }>
}
```

When delivery is omitted, `delivery` and `totals` are null and only `subtotal` is displayed. When delivery is supplied, `totals` is non-null and `totals.subtotal` equals the top-level subtotal. `quoteId` is a signed, expiring encoding of the canonical cart, delivery, and quote timestamp; it needs no database row. The review step obtains a fresh quote and compares it with the previous quote to show changes. Order creation does not accept quoted totals.

### Packeta locations

`GET /api/delivery/packeta/points?kind=box&countryCode=CZ&locale=cs&limit=50&cursor=...`

Optional `lat` and `lng` are finite WGS84 coordinates used only for nearest-first sorting. There is no `q`, city, postcode, or other text-search parameter.

```ts
type PacketaPointsResponse = {
  items: Array<{
    id: string
    kind: 'box' | 'branch'
    name: string
    street: string
    city: string
    postalCode: string
    countryCode: CountryCode
    latitude: number
    longitude: number
    distanceMeters?: number
    openingHours: Record<string, string>
    wheelchairAccessible: boolean | null
    maxWeightGrams: number | null
    url: string | null
  }>
  nextCursor: string | null
  cache: { syncedAt: string, stale: boolean }
}
```

Only active `displayFrontend` locations are returned. HTML direction fields are stripped or sanitized with a narrow allowlist before any display. External images and upstream tracking scripts are not embedded.

`POST /api/delivery/packeta/refresh` is not public. Feed refresh is scheduler or admin only.

### Create order

`POST /api/orders`

Requires an `Idempotency-Key` header containing a random 128-bit or stronger value and the normal JSON content type.

```ts
type CreateOrderRequest = {
  locale: Locale
  items: CartItemInput[]
  customer: CustomerInput
  billingAddress: AddressInput
  delivery: DeliveryInput
  paymentMethod: 'placeholder'
  termsAccepted: true
  termsVersion: string
  privacyVersion: string
}

type CreateOrderResponse = {
  orderNumber: string
  status: 'awaiting_payment'
  paymentStatus: 'pending'
  totals: PriceBreakdown
  manageUrl: string
  accessToken: string | null
  createdAt: string
}
```

The handler validates all fields, reloads variants, validates the selected active point or enabled home carrier, recalculates totals, checks the legal versions, and writes the order, snapshots, hashed management token, idempotency record, initial event, and email job in one transaction. Acceptance time and a keyed HMAC of the request IP are recorded server-side; the IP hash is purged after 90 days. On the first response, `accessToken` contains the raw token and `manageUrl` contains the secure link. The response also sets the order-scoped cookie so the current browser need not expose the token again.

Repeating the same key and canonical request hash returns the original order without another email, sets a fresh order cookie, returns `accessToken: null`, and returns a tokenless same-origin order path in `manageUrl`. The stored idempotency response contains no raw token or token-bearing URL. The same key with a different hash returns 409. Idempotency records expire after 24 hours; order numbers and database uniqueness remain permanent protections. If the original response was lost and the replacement cookie is unavailable, the customer uses tracking-link recovery.

### Customer access and tracking

`POST /api/public/orders/access`

Body:

```ts
{ orderNumber: string, accessToken: string }
```

On success returns `{ "orderNumber": "PL-2026-000123", "expiresAt": "ISO" }` and sets the signed order cookie. In one `BEGIN IMMEDIATE` transaction, the server hashes the presented token, loads its `order_access_tokens` row and associated order, and requires `token.token_version == orders.access_token_version`, matching order ID and number, null `revoked_at`, and expiry in the future. It updates `last_used_at` using that validated generation and commits before issuing the cookie. A mismatched generation returns 401. If revocation follows a successful exchange, the per-request cookie generation check denies subsequent access. Invalid pairs return the same 401 response. The cookie contains only order ID, token version, issue time, and expiry.

`GET /api/public/orders/:orderNumber`

Requires the matching signed order cookie. Returns:

```ts
type CustomerOrderResponse = {
  orderNumber: string
  locale: Locale
  status: OrderStatus
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded'
  createdAt: string
  items: PricedItem[]
  totals: PriceBreakdown
  delivery: {
    method: DeliveryMethod
    destinationLabel: string
    address?: AddressInput
    point?: {
      id: string
      name: string
      street: string
      city: string
      postalCode: string
    }
  }
  paymentInstructions: string | null
  invoice: null | {
    number: string
    issuedAt: string
    artifactStatus: 'pending' | 'ready' | 'failed'
    htmlUrl: string
    pdfUrl: string | null
  }
  timeline: Array<{
    id: string
    code: string
    occurredAt: string
    label: string
  }>
}
```

It does not return access-token hashes, internal notes, admin identities, job payloads, or safe but unnecessary server metadata. Customer `invoice.htmlUrl` is the localized `/orders/[orderNumber]/invoice` or `/en/orders/[orderNumber]/invoice` application route and requires the matching customer order cookie. Customer `invoice.pdfUrl` targets the protected public PDF endpoint. An admin session by itself does not authorize either customer URL.

`POST /api/public/orders/recover`

Body `{ "orderNumber": string, "email": string, "locale": Locale }`. Always returns 202 with `{ "accepted": true }`. On a match, one transaction increments `orders.access_token_version`, sets `revoked_at` on every existing token row, inserts the recovery token hash with the new generation, and queues the recovery email. Previous customer cookies and management links fail the generation or revocation checks. Repeated requests are rate limited and use a generic response to prevent order enumeration.

`POST /api/public/orders/logout` clears the current order cookie. All customer mutations require a matching Origin header.

### Customer invoice and health

- `GET /api/public/orders/:orderNumber/invoice.pdf` requires the matching order cookie, an issued invoice, and `artifactStatus: ready`. Returns `application/pdf`, private no-store headers, and a safe filename. A pending artifact returns 409 and a failed artifact returns 503 without exposing the internal error.
- `GET /api/health` is public and intentionally minimal.

The printable HTML invoice is an application route, not an unauthenticated raw file. Static generated invoice files are never placed under `public`.

## 11. Admin API contracts

### Authentication and session

`POST /api/admin/auth/google`

```ts
// Request
{ accessToken: string }

// Response
{
  admin: { email: string, name: string },
  csrfToken: string,
  expiresAt: string
}
```

The server calls Google's token-info endpoint over TLS and validates the access token, audience against the configured Google client ID, expiry, verified email, and returned identity. The admin flow requests only `openid`, `email`, and `profile` scopes, never customer address or phone scopes. It also retrieves userinfo when needed to confirm identity. The normalized email must exactly match one entry in `ADMIN_EMAILS`. The Google token is then discarded and is never saved in the database, session cookie, logs, or admin response.

Success creates a random session ID and an HMAC-SHA-256 signed cookie. Only a hash of the session ID is stored. The cookie name is `__Host-pluto_admin`, with `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`, and no Domain. Session lifetime is 8 hours idle and 12 hours absolute. Logout, password-independent Google revocation, and admin allowlist removal are handled by session deletion or denial on subsequent requests.

`GET /api/admin/session` returns the same admin, fresh CSRF token, and expiry for a valid session, or 401. `POST /api/admin/auth/logout` deletes the session and clears the cookie.

Every admin mutation requires `X-CSRF-Token`, an Origin matching `APP_ORIGIN`, and the session cookie. The CSRF token is an HMAC derived from the server session ID and purpose, not the Google token. Every admin handler checks authorization server-side; hiding navigation is not a control.

### Order list and detail

`GET /api/admin/orders?status=paid&cursor=...&limit=50`

Allowed status filters are the defined order statuses plus `exceptions`. There is no `q` parameter. Returns:

```ts
type AdminOrderListItem = {
  id: string
  orderNumber: string
  createdAt: string
  status: OrderStatus
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded'
  customerName: string
  customerEmail: string
  total: Money
  deliveryMethod: DeliveryMethod
  shipmentStatus: string
  emailHealth: 'none' | 'queued' | 'sent' | 'failed'
  version: number
}
```

`GET /api/admin/orders/:id` returns:

```ts
type AdminOrderDetail = Omit<CustomerOrderResponse, 'delivery' | 'invoice'> & {
  id: string
  version: number
  customer: CustomerInput
  billingAddress: AddressInput
  delivery: CustomerOrderResponse['delivery'] & {
    countryCode: CountryCode
    homeCarrier: null | { id: string, name: string }
  }
  paymentProvider: 'placeholder'
  paymentReference: string | null
  paidAt: string | null
  refundedAt: string | null
  legalConsent: {
    termsVersion: string
    privacyVersion: string
    acceptedAt: string
  }
  invoice: null | {
    number: string
    issuedAt: string
    artifactStatus: 'pending' | 'ready' | 'failed'
    htmlUrl: string
    pdfUrl: string | null
  }
  shipment: {
    status: 'not_created' | 'pending' | 'created' | 'submitted' | 'ready_for_pickup'
      | 'out_for_delivery' | 'delivered' | 'returning' | 'returned' | 'cancelled' | 'error'
    creationAttempt: number
    packetaPacketId: string | null
    barcode: string | null
    courierNumber: string | null
    storedUntil: string | null
    lastSyncedAt: string | null
    safeError: string | null
    labelUrl: string | null
  }
  notes: Array<{ id: string, adminEmail: string, body: string, createdAt: string }>
  emails: Array<{
    id: string
    type: EmailType
    status: 'queued' | 'sending' | 'sent' | 'failed'
    toEmail: string
    subject: string
    attemptCount: number
    sentAt: string | null
    safeError: string | null
  }>
  audit: Array<{
    id: string
    actorType: 'customer' | 'admin' | 'system' | 'packeta'
    actorId: string | null
    eventType: string
    data: Record<string, unknown>
    createdAt: string
  }>
}
```

The raw management token, session hashes, SMTP credentials, Packeta credentials, and Google access tokens are never included. Audit `data` uses per-event allowlists so it cannot become a side channel for secrets or full request payloads.

Admin `invoice.htmlUrl` is exactly `/admin/orders/{id}/invoice`, and `invoice.pdfUrl` is `/api/admin/orders/{id}/invoice.pdf` when the artifact is ready. The HTML target is a server-rendered dynamic page that requires the valid admin session cookie, loads the issued invoice and line snapshots for that order after authorization, and returns `text/html; charset=utf-8` with private no-store and frame-denial headers. A customer order cookie does not authorize it. Unauthenticated HTML requests respond 302 to `/admin/login`, authenticated but forbidden requests return 403, and a missing order or invoice returns 404. The admin HTML and PDF use the same issued snapshot as the customer artifacts.

### Admin actions

All order action and note bodies include `version`. All return the full updated admin order detail. Invalid transitions return 409 with a stable code. The feed-refresh body is empty because it does not mutate an order.

| Route | Additional body | Effect |
| --- | --- | --- |
| `POST /api/admin/orders/:id/actions/mark-paid` | `{ paidAt?: string, paymentReference?: string }` | Atomically marks placeholder payment paid, moves `awaiting_payment` to `paid`, and queues invoice issue. Successful invoice and PDF creation queues the payment email. |
| `POST /api/admin/orders/:id/actions/create-packet` | none | For a `paid` order with no packet, creates the initial shipment and moves it to `processing`. Also retries a `processing` order only when its shipment is `not_created`, has no packet ID, and has no active creation job. Queues one job for the current `creation_attempt`; never claims a packet ID synchronously. |
| `POST /api/admin/orders/:id/actions/reconcile-packet` | `{ outcome: 'found' | 'not_found', verificationNote: string, ... }` | Resolves an unknown creation outcome using the exact contract below. Found attaches upstream identifiers and queues synchronization without `createPacket`; not-found restores a retryable `not_created` state. |
| `POST /api/admin/orders/:id/actions/sync-packet` | none | Calls or queues current status and full tracking sync, then maps shipment and order events. |
| `POST /api/admin/orders/:id/actions/mark-shipped` | `{ shippedAt?: string }` | Records physical handover when eligible and queues shipping email. |
| `POST /api/admin/orders/:id/actions/cancel` | `{ reason: string }` | Requests cancellation. An order without an active packet becomes cancelled immediately; otherwise it remains in its current pre-handover state until Packeta confirms packet cancellation. |
| `POST /api/admin/orders/:id/actions/refund` | `{ refundedAt?: string, paymentReference?: string, reason: string }` | Records an externally completed refund. Does not charge or refund through a provider. |
| `POST /api/admin/orders/:id/actions/revoke-access` | none | In one transaction increments `orders.access_token_version`, sets `revoked_at` on every token row, and audits the admin action. Existing management links and cookies fail subsequent generation checks. |
| `POST /api/admin/orders/:id/notes` | `{ body: string }` | Adds an immutable internal note and audit event. |
| `POST /api/admin/orders/:id/emails` | `{ type: EmailType }` | Queues a manual resend using the order locale and current issued artifacts. |
| `POST /api/admin/delivery/packeta/refresh` | `{}` | Serializes and refreshes branch, box, and home-carrier feeds. |

The reconciliation request is a discriminated union:

```ts
type ReconcilePacketRequest =
  | {
      version: number
      outcome: 'found'
      packetaPacketId: string
      barcode: string
      courierNumber?: string
      verificationNote: string
    }
  | {
      version: number
      outcome: 'not_found'
      verificationNote: string
    }
```

Both outcomes require admin session, CSRF and Origin checks, the current order `version`, order status `processing`, shipment status `error`, `safeError: 'reconciliation_required'`, no stored packet ID, and no running creation job. `packetaPacketId` must contain the documented unsigned numeric ID as a string, `barcode` must be its valid Z-prefixed barcode, and `verificationNote` records where the admin checked the unique shop order number without including credentials or upstream response payloads. Identifier uniqueness conflicts and stale versions return 409.

- **Found:** in one transaction, mark the unknown creation job `done` with `result_code: 'reconciled_externally'` and `dispatch_state: 'committed'`, clear its lease and `last_safe_error`, store the packet ID, barcode, and optional courier number, set shipment status `created`, clear `safeError`, increment order and shipment versions, and append `packeta_reconciliation_found` with admin identity, identifiers, note, and server timestamp. Queue a `sync-packet` job for the attached packet. If home delivery lacks a courier number, that job obtains it through the documented carrier operation before label retrieval. The order remains `processing` until physical handover. This path never calls or queues `createPacket`.
- **Not found:** in one transaction, mark the unknown creation job `failed` with `result_code: 'reconciled_not_found'`, retain its `possibly_dispatched` marker as audit history, clear its lease and `last_safe_error`, increment `shipments.creation_attempt`, set shipment status `not_created`, clear `safeError`, increment order and shipment versions, and append `packeta_reconciliation_not_found` with admin identity, note, and server timestamp. The order remains `processing`. No creation job is left active, so the versioned `create-packet` action is immediately eligible to queue a new `not_dispatched` job using the incremented attempt. The previous attempt cannot write its result because jobs carry and verify the attempt number.

Both responses return the updated `AdminOrderDetail`. Every reconciliation is versioned and audited, and only the not-found path makes packet creation eligible again.

Additional protected downloads:

- `GET /api/admin/orders/:id/invoice.pdf`
- `GET /api/admin/orders/:id/label.pdf`
- `GET /api/admin/emails/:id` returns metadata, safe attempt errors, plain text, and sanitized HTML for a sandboxed preview.

Label download uses Packeta `packetLabelPdf` for internal pickup delivery and the documented carrier-label operation for external home-delivery carriers when required. It returns 409 when a tracking number or label is not yet available. PDF responses are private, no-store, and validated by content signature before storage or download.

## 12. Persistent data model

Drizzle migrations create the following logical schema. SQLite primary and foreign keys are text UUIDs unless stated otherwise. `created_at` and `updated_at` are required UTC timestamps. JSON columns contain validated snapshots, not arbitrary unbounded request bodies. Sensitive columns are omitted from ordinary application logs.

### Catalogue

- `products`: `id`, `slug` unique, `active`, `created_at`, `updated_at`.
- `product_translations`: `product_id`, `locale`, `name`, `description`; unique product and locale.
- `variants`: `id`, `product_id`, `model_id`, `colour_id`, `swatch`, `available`, `list_price_minor`, `current_price_minor`, `currency`, `weight_grams`, `max_quantity`, `sort_order`, timestamps.
- `variant_translations`: `variant_id`, `locale`, `model_label`, `colour_label`; unique variant and locale.

The existing single product is seed data. Prices can be changed by a migration or a narrowly scoped administrative data process; no catalogue CMS is implied.

### Orders and audit

- `orders`: `id`, `order_number` unique, `locale`, `status`, `payment_provider`, `payment_status`, `payment_reference`, `paid_at`, `refunded_at`, `currency`, `subtotal_minor`, `shipping_minor`, `vat_minor`, `total_minor`, `vat_rate_bps`, `vat_payer`, `customer_email`, `customer_phone`, `first_name`, `last_name`, `company_name`, `company_id`, `vat_id`, `billing_address_json`, `delivery_method`, `delivery_country`, `delivery_address_json`, `packeta_point_id`, `packeta_point_snapshot_json`, `home_carrier_id`, `home_carrier_snapshot_json`, `terms_version`, `privacy_version`, `terms_accepted_at`, `consent_ip_hash`, `access_token_version`, `version`, `created_at`, `updated_at`.
- `order_access_tokens`: `id`, `order_id`, `token_hash` unique, `token_version`, `purpose` (`checkout`, `email`, `recovery`), `created_at`, `expires_at`, `revoked_at`, `last_used_at`. Raw tokens are never stored. An index on order ID and token version supports atomic generation checks and revocation of all rows.
- `order_items`: `id`, `order_id`, `variant_id`, `product_snapshot_json`, `quantity`, `unit_list_minor`, `unit_current_minor`, `line_total_minor`, `currency`, `weight_grams`.
- `order_events`: `id`, `order_id`, `actor_type` (`customer`, `admin`, `system`, `packeta`), `actor_id`, `event_type`, `data_json`, `created_at`. Events are append-only.
- `order_notes`: `id`, `order_id`, `admin_email`, `body`, `created_at`.
- `idempotency_keys`: `key`, `route`, `request_hash`, `order_id`, `response_json`, `created_at`, `expires_at`; unique route and key.

Customer, billing, delivery, point, and product snapshots use versioned JSON schemas. `order_number` is generated inside a transaction as `PL-YYYY-NNNNNN`. Database uniqueness is mandatory even if a sequence table is introduced.

### Packeta and shipments

- `packeta_points`: composite key `kind`, `id`, and `locale`, plus `country_code`, `name`, `street`, `city`, `postal_code`, `latitude`, `longitude`, `active`, `display_frontend`, `wheelchair_accessible`, `max_weight_grams`, `opening_hours_json`, `url`, `raw_safe_json`, `synced_at`.
- `packeta_carriers`: `id`, `country_code`, `name`, `available`, `api_allowed`, `separate_house_number`, `requires_email`, `requires_phone`, `requires_size`, `max_weight_grams`, `currency`, `raw_safe_json`, `synced_at`.
- `packeta_feed_state`: `feed_kind`, `locale`, `last_success_at`, `last_attempt_at`, `safe_error`, `payload_hash`.
- `shipments`: `id`, `order_id` unique, `status`, `creation_attempt`, `packeta_packet_id` unique when present, `barcode`, `carrier_id`, `courier_number`, `label_path`, `last_status_code`, `last_synced_at`, `stored_until`, `safe_error`, `version`, timestamps. `creation_attempt` starts at 1 and increments only after audited not-found reconciliation.
- `shipment_events`: `id`, `shipment_id`, `source`, `external_code`, `occurred_at`, `safe_status_text`, `external_tracking_code`, `data_json`; unique shipment ID, source, external code, timestamp, and tracking code to deduplicate polling.

Feed raw snapshots exclude credentials and retain only documented public point or carrier data. Order delivery snapshots survive later feed deletion.

### Invoices

- `invoices`: `id`, `order_id` unique, `invoice_number` unique, `status` (`issued`), `artifact_status` (`pending`, `ready`, `failed`), `locale`, `issued_at`, `taxable_supply_date`, `supplier_snapshot_json`, `customer_snapshot_json`, `delivery_snapshot_json`, `currency`, `subtotal_minor`, `shipping_minor`, `vat_minor`, `total_minor`, `vat_rate_bps`, `vat_payer`, `payment_reference`, `pdf_path`, `created_at`.
- `invoice_items`: `id`, `invoice_id`, `kind` (`product`, `shipping`), `description_json`, `quantity`, `unit_gross_minor`, `line_gross_minor`, `line_net_minor`, `line_vat_minor`, `vat_rate_bps`, `sort_order`.
- `invoice_sequences`: `year`, `next_number`, with transaction-protected increment.

Invoice number format is `INV-YYYY-NNNNNN`. PDF and HTML render the same database snapshot. An issued row or file is never edited to reflect later customer or company configuration. Corrections require a future credit-note feature, not mutation.

### Admin, email, and jobs

- `admin_sessions`: `id_hash`, `email`, `name`, `csrf_context_hash`, `created_at`, `last_seen_at`, `idle_expires_at`, `absolute_expires_at`, `revoked_at`.
- `emails`: `id`, `order_id`, `type`, `locale`, `to_email`, `from_email`, `subject`, `text_body`, `html_body`, `status` (`queued`, `sending`, `sent`, `failed`), `attempt_count`, `provider_message_id`, `safe_error`, `next_attempt_at`, `sent_at`, `manual_resend`, `created_at`, `updated_at`.
- `email_attempts`: `id`, `email_id`, `attempt_number`, `started_at`, `finished_at`, `status`, `safe_error`, `provider_message_id`.
- `jobs`: `id`, `type`, `dedupe_key` unique, `payload_json`, `status` (`queued`, `running`, `done`, `failed`), `result_code`, `dispatch_state` (`not_dispatched`, `possibly_dispatched`, `committed`), `dispatch_marked_at`, `attempt_count`, `max_attempts`, `run_at`, `locked_at`, `locked_by`, `lease_token` unique when present, `lease_expires_at`, `last_safe_error`, `created_at`, `updated_at`. Every `create_packet` job starts as `not_dispatched` with a null marker timestamp; other job types use null dispatch fields. The marker and timestamp are updated only in the transactional worker protocol below.
- `rate_limits`: `key_hash`, `bucket_started_at`, `count`, `expires_at`; composite primary key on key hash and bucket start. Keys are keyed hashes of route class, trusted IP, and optional normalized recovery identity, never raw IPs or email addresses.

Job payloads reference entity IDs rather than duplicating credentials or large PDF bodies. Email bodies do contain the management URL needed for delivery and are visible only through authorized admin preview. Operational logs use email ID and order ID, not message bodies.

Indexes cover order status and creation, order events, shipment packet ID, active job run time, unsent email, point country and kind, session expiry, and idempotency expiry.

## 13. State machines and background processing

### Order and payment

Allowed order transitions:

```text
awaiting_payment -> paid | cancelled
paid             -> processing | cancelled | refunded
processing       -> shipped | cancelled | refunded
shipped          -> delivered | returned
delivered        -> refunded
cancelled        -> terminal
returned         -> refunded
refunded         -> terminal
```

`cancelled` from processing is allowed only before physical handover and after any required Packeta cancellation succeeds. `refunded` records an external financial action and does not automatically undo Packeta delivery. Payment status is separately `pending`, `paid`, or `refunded`; `failed` is reserved for a future real provider and is not set by the placeholder.

Every transition checks the current version and records one order event. Automatic Packeta mapping may advance shipment-related states but never marks an unpaid order paid.

### Shipment

Shipment statuses are `not_created`, `pending`, `created`, `submitted`, `ready_for_pickup`, `out_for_delivery`, `delivered`, `returning`, `returned`, `cancelled`, and `error`. Mapping uses Packeta numeric code and `codeText`, not localized free text. Unknown statuses preserve the raw safe status in admin and leave the last known customer state intact.

Packet creation has at most one active durable job per order and uses the dedupe key `create_packet:{orderId}:{creationAttempt}`. Shipment creation transitions are `not_created -> pending` when a job is queued, `pending -> created` only when upstream identifiers are committed, `pending -> error` with `reconciliation_required` after any uncertain dispatch, `error -> created` for found reconciliation, and `error -> not_created` with an incremented attempt for not-found reconciliation. A job that never reaches its dispatch marker leaves the shipment `pending` and may be requeued; it never calls Packeta.

The worker uses this required protocol. `transaction` means `BEGIN IMMEDIATE`, and every assertion failure aborts that transaction. Each claim generates a unique `leaseToken` and bounded `leaseExpiresAt`. Inside every transaction, `job` and `shipment` are freshly reloaded and locked for update, so assertions never rely on the worker's stale in-memory rows:

```ts
async function runCreatePacket(job, workerId, leaseToken) {
  // Claim and attribute validation finish before this point.
  await transaction(() => {
    assert(job.status === 'running')
    assert(job.lockedBy === workerId && job.leaseToken === leaseToken)
    assert(job.leaseExpiresAt > now())
    assert(job.creationAttempt === shipment.creationAttempt)
    assert(job.dispatchState === 'not_dispatched')
    assert(shipment.packetaPacketId === null)
    job.dispatchState = 'possibly_dispatched'
    job.dispatchMarkedAt = now()
    shipment.status = 'pending'
    appendSystemEvent('packeta_dispatch_marked', { jobId: job.id })
    persist(job, shipment)
  }) // The marker must commit before any createPacket call.

  let packet
  try {
    packet = await packeta.createPacket(validatedAttributes)
  } catch (error) {
    await bestEffortMarkReconciliationRequired(job, error)
    return
  }

  try {
    await transaction(() => {
      assert(job.status === 'running')
      assert(job.lockedBy === workerId && job.leaseToken === leaseToken)
      assert(job.leaseExpiresAt > now())
      assert(job.creationAttempt === shipment.creationAttempt)
      assert(job.dispatchState === 'possibly_dispatched')
      assert(shipment.packetaPacketId === null)
      shipment.packetaPacketId = packet.id
      shipment.barcode = packet.barcode
      shipment.status = 'created'
      shipment.safeError = null
      job.dispatchState = 'committed'
      job.status = 'done'
      job.resultCode = 'created'
      clearJobLeaseAndError(job)
      appendSystemEvent('packeta_packet_created', { jobId: job.id, packetId: packet.id })
      persist(job, shipment)
    })
  } catch (error) {
    // Packeta accepted, but the local ID commit did not complete.
    await bestEffortMarkReconciliationRequired(job, error)
  }
}
```

If the pre-dispatch transaction fails, no upstream call has begun. The worker may retry only while the persisted marker remains `not_dispatched`; if the local error cannot be written, expired-lease recovery applies. After the marker commits, every upstream exception, process crash, or local result-write failure is treated as uncertain.

`bestEffortMarkReconciliationRequired` also reloads the job for update and first requires the same `running` status, worker ID, lease token, and unexpired lease. A stale worker returns without any database write. Only a current worker proceeds to verify the attempt and absent packet ID, mark the job `failed` with `last_safe_error: 'reconciliation_required'`, release its lease and token, set the shipment to `error` with the same code, and append a deduplicated system audit event. If that write fails, expired-lease recovery performs the same transition. No catch path requeues a marked job.

If the result-commit assertions fail after lease expiry or recovery, the late response is discarded with only a credential-free operational log. It does not attach the packet, clear either error, change either version, or alter job or shipment state. The recovered job remains `failed`, shipment remains `error` with `safeError: 'reconciliation_required'`, and packet ID remains null. Found reconciliation remains the sole `error -> created` path and is responsible for attaching the upstream identifiers, clearing job and shipment errors, committing the recovered dispatch, and queuing synchronization atomically.

Expired-lease recovery handles `create_packet` separately from all other jobs in one transaction per job:

- `not_dispatched` proves the upstream call never began. Requeue the same job and attempt, clear its lease, retain shipment `pending`, and leave the marker timestamp null.
- `possibly_dispatched` with no committed packet ID means acceptance and outcome are unknown. Mark the job `failed` with `reconciliation_required`, clear its lease, set shipment `error` with that code, and append the deduplicated system audit event. Never requeue it.
- `committed` with a stored packet ID is finalized as `done` and shipment `created` if a crash interrupted only lease cleanup. A marker other than `not_dispatched` with no packet ID is an invariant failure and enters `reconciliation_required`, never retry.

Staff then check the unique shop order number in Packeta and submit the versioned `reconcile-packet` action. Found reconciliation also sets the recovered job's `dispatch_state` to `committed` while attaching identifiers. Not-found leaves the old marked job unchanged as audit history and creates any subsequent job with `dispatch_state: 'not_dispatched'` for the incremented attempt. This covers both an explicit timeout and a crash or local-write failure after upstream acceptance but before the packet-ID commit.

Polling for active packets runs every 15 minutes with jitter. Feed refresh runs four times daily between 07:00 and 21:00 local time at off-hour minutes, with a seasonal hourly option. A feed is stale after 24 hours. Existing cached points may be quoted with a warning until 72 hours; after that, new pickup orders return `delivery_unavailable`. Home delivery uses the configured enabled carrier snapshot and is validated again when creating a packet.

### Jobs and retries

- The worker claims jobs with a database transaction and lease, not an in-memory queue. A process restart requeues expired leases for ordinary jobs, but `create_packet` follows the dispatch-state recovery protocol above: only `not_dispatched` creation jobs requeue, while every potentially dispatched creation job enters `reconciliation_required`.
- SMTP and safe read-only Packeta calls retry with exponential delays of approximately 1, 5, 15, and 60 minutes, capped at eight attempts. Jitter prevents synchronized retries.
- Packet creation follows the reconciliation rule above. Invoice creation is idempotent by unique order ID and invoice number allocation is transactional. The invoice job generates the PDF before atomically marking the artifact ready and queueing `payment_received`; that email attaches the generated PDF rather than racing its creation.
- Permanent configuration or validation errors become `failed` immediately and surface in admin. Jobs never log request bodies, authorization headers, cookies, message bodies, or credentials.
- Email failure never changes the paid or shipment state. Admin sees failed email health and can resend after fixing configuration.

## 14. Packeta integration

Use the official endpoints only from server code:

- Branch feed: `https://pickup-point.api.packeta.com/v5/__API_KEY__/branch/json`
- Box feed: `https://pickup-point.api.packeta.com/v5/__API_KEY__/box/json`
- Carrier feed required for home delivery: `https://pickup-point.api.packeta.com/v5/__API_KEY__/carrier/json`
- REST/XML packet API: `https://www.zasilkovna.cz/api/rest`

The `__API_KEY__` path placeholder is substituted with private server configuration at request time. Branch and box requests use `country` and `lang` filters. The carrier feed uses `lang` and is then filtered by configured enabled carrier IDs. Upstream hosts and paths are fixed allowlists; the browser cannot supply a proxy URL.

Implementation references are the official [Packeta pickup-point feed documentation](https://docs.packeta.com/docs/pudo-delivery/packeta-pudos), [home-delivery guide](https://docs.packeta.com/guides/integration-by-service/home-delivery), [API methods](https://docs.packeta.com/docs/api-reference/api-methods), and [data structures](https://docs.packeta.com/docs/api-reference/data-structures). Confirm production account-specific behavior in Packeta's test environment before enabling live packet creation.

### Packet mapping

For box and branch delivery, `addressId` is the selected point ID. For home delivery, `addressId` is the configured Packeta carrier ID and structured address fields are supplied. Common attributes are:

| Packeta attribute | Shop source |
| --- | --- |
| `number` | Unique shop order number |
| `name`, `surname` | Customer snapshot |
| `company` | Optional company name |
| `email`, `phone` | Normalized customer contact |
| `addressId` | Point ID or enabled home carrier ID |
| `value`, `currency` | Stored insured total converted to upstream decimal and CZK |
| `weight` | Positive total variant weight converted from grams to kilograms |
| `eshop` | Private configured sender indication |
| `street`, `houseNumber`, `city`, `zip` | Home-delivery address only |
| `size` | Configured dimensions only when the selected carrier requires them |

Do not send cash on delivery. Validate Packeta's length, phone, postal, weight, dimension, and character constraints at order creation and again before packet creation. Address detail that the selected carrier cannot accept remains in the shop snapshot and is shown to staff; it is not silently concatenated into fields with incompatible validation.

Use `packetStatus` for current state, `packetTracking` for Packeta history, and `packetCourierTracking` for external-carrier history when applicable. For home delivery, obtain the external tracking number with `packetCourierNumberV2` before requesting `packetCourierLabelPdf`. Use `packetLabelPdf` for internal Packeta box and branch packets. Store PDFs outside the public directory. Upstream calls have bounded timeouts, response-size limits, XML parsing with external entities disabled, and safe error mapping.

## 15. Invoice and email design

### Invoice content

The invoice contains seller legal name, registered office, company ID, configured VAT ID when applicable, customer billing identity, invoice and order numbers, issue date, taxable supply date, payment reference, currency, line descriptions, quantities, net, VAT, gross, shipping, total, and configured non-VAT-payer wording when applicable. It does not contain a management token or internal note.

HTML uses a print stylesheet with A4 sizing, readable table headers, no navigation, and no third-party resources. PDF generation embeds a font supporting Czech diacritics. The same invoice snapshot drives HTML, PDF, and email attachment. Missing font or PDF-generation failure leaves the issued database invoice available for retry but shows an honest artifact error.

### Automatic email matrix

| Trigger | Type | Required content |
| --- | --- | --- |
| Order created | `order_confirmation` | Order number, items, total, pending-payment explanation, configured instructions, secure management link. |
| Payment marked paid | `payment_received` | Paid amount and reference, invoice link, and the completed invoice PDF attachment. |
| Packet handed over | `shipment_shipped` | Delivery destination, tracking state, secure order link. |
| Ready at pickup point | `shipment_ready_for_pickup` | Point details and storage deadline when Packeta provides it. |
| Delivered | `shipment_delivered` | Delivery confirmation and support contact. |
| Cancelled | `order_cancelled` | Cancellation and any external-payment next steps. |
| Refund recorded | `order_refunded` | Amount and external refund reference, without claiming provider execution. |
| Recovery requested | `tracking_link` | New secure management link. |

Templates produce both HTML and plain text, use the order locale, and share the storefront's simple brand presentation. Whenever an email needs a management link, the token service reads the current order generation and inserts the new token hash with that generation in one transaction before rendering the body; raw tokens never appear in job payloads. There are no tracking pixels, remote images, marketing inserts, or middle-dot characters. URLs use `APP_ORIGIN`; template interpolation is escaped. SMTP envelope from, display from, and reply-to are configurable.

Automatic effects use a dedupe key such as order ID, type, and relevant invoice or shipment event. Manual resend creates a separate audited email row. SMTP provider message ID and timestamps are stored when available. Body retention is 90 days by default, after which bodies can be purged while retaining delivery metadata for order audit; order and invoice retention follows applicable accounting law.

## 16. Security and privacy controls

### Secrets and configuration

- Packeta feed key, Packeta API password, SMTP password, and session-signing secret exist only in deployment secrets and server runtime configuration. They are never placed in `NUXT_PUBLIC_*`, browser bundles, this document, source, logs, email previews, or error responses.
- `.env` and generated data remain ignored. `.env.example` may contain variable names and non-secret placeholders only. Repository secret scanning and a client-bundle string review are release checks.
- Session signing uses a random secret of at least 32 bytes. Key rotation supports a current and previous verification secret for a bounded session lifetime, then invalidates old sessions.
- Production runs with least-privilege database and file permissions. Private artifacts are outside the static public directory. Backups are encrypted and access controlled.

### API and browser protections

- Same-origin API only. No permissive CORS. Enforce JSON content type, bounded body sizes, bounded arrays, string lengths, and response sizes.
- Parameterized ORM queries, Vue escaping, sanitized feed HTML, and sandboxed email previews prevent injection. XML external entities are disabled.
- Admin and customer mutations validate Origin. Admin additionally requires CSRF HMAC and SameSite Strict cookies. Login CSRF is mitigated by Origin checks and a short request body timeout.
- Security headers include a restrictive CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, frame ancestors of none, and HSTS at the TLS proxy. Google script and connection allowances are limited to pages that explicitly use Google sign-in.
- `Cache-Control: no-store` applies to auth, order, admin, invoice, label, and email-preview responses. Catalogue and point responses may use short private or public caching only when they contain no personal data.
- Rate limits are applied by trusted proxy IP and route: admin login 10 per 15 minutes, order creation 3 per minute and 10 per hour, recovery 5 per 15 minutes, and general API 120 per minute. Add stricter per-email recovery limits without revealing whether an email exists. Return `Retry-After`.
- Trust forwarded IP headers only from configured proxies. Login and recovery responses are generic and timing differences are reduced where practical.
- File downloads are authorized before reading, path traversal is impossible because paths come from server-generated IDs, and PDF magic bytes and maximum size are validated.

### Data protection

- Customer order access requires the management token exchange and matching signed cookie. Token hashes, token versions, no third-party order-page resources, and no-store headers reduce disclosure risk.
- Admin access revalidates session expiry and allowlist membership. Admin actions are audited by normalized email. Google access tokens are discarded after verification.
- No full payment-card data is collected. No advertising or analytics cookie is introduced. Cart local storage and essential order/admin cookies are documented.
- Update the privacy page to name the Node host, SQLite order processing, Packeta, SMTP provider, Google optional prefill and admin sign-in, retention, international transfers, legal bases, and GDPR rights. Essential storage is explained; nonessential future services require separate consent.
- Collect only fields needed for contract, delivery, invoice, and support. Operational logs use request ID and entity ID, redact authorization, cookies, query tokens, addresses, and email bodies, and have short retention.
- Provide a process for access, correction, deletion where legally permitted, and breach response. Accounting records are retained only for the applicable statutory period.

### Release security review

Before launch, exercise unauthenticated and cross-order access attempts, expired and forged cookies, CSRF without token, non-allowlisted Google accounts, incorrect token audience, replayed order submissions, invalid Packeta points, oversized payloads, XML and HTML injection, rate limits, and private-file path access. Run dependency audit and inspect the built client for private configuration names or values. Any high-severity finding blocks production release.

## 17. Legal content requirements

`/terms` and `/en/terms` must describe the actual implemented service and be reviewed by qualified Czech counsel before production. Content sections are:

1. Seller identity and contact, using Pluto Labs s.r.o., IČO 22573968, Římská 1240/39, 120 00 Praha 2, plus configured email and VAT information when applicable.
2. Product and configuration description, order process, correction of input before submission, contract language, and when the purchase contract is formed.
3. Prices in CZK, shipping charges, VAT treatment, placeholder payment process, and the absence of online card charging.
4. Packeta box, branch, and home delivery, delivery-time estimates as non-guaranteed unless legally binding, ownership and risk transfer, and what happens after a failed pickup.
5. EU and Czech consumer withdrawal rights, normally 14 days after delivery, model withdrawal instructions and form, return address, return-cost allocation, and refund timing. Do not claim a personalized-goods exception merely because the customer chooses a standard colour.
6. Statutory conformity and complaint rights, including the applicable two-year consumer guarantee framework, complaint contact, and handling procedure.
7. Consumer dispute resolution through the Czech Trade Inspection Authority and other legally required information. Do not add an obsolete EU online-dispute-platform link.
8. Liability, intellectual property, acceptable use, severability, applicable Czech law, mandatory consumer protections, terms versioning, and contact for support.

Checkout stores the displayed terms and privacy versions and acceptance timestamp. Material changes require a new version and new future checkouts must use it; existing orders retain their accepted version. Legal copy, emails, and invoices must not contradict the placeholder payment flow.

## 18. Runtime configuration and deployment

### Configuration contract

The implementation documents these names in `.env.example` without real values:

- Public: `NUXT_PUBLIC_GOOGLE_CLIENT_ID`, `NUXT_PUBLIC_SITE_URL`.
- Application: `APP_ORIGIN`, `APP_ENV`, `DATABASE_PATH`, `STORAGE_PATH`, `SESSION_SECRET`, `SESSION_PREVIOUS_SECRET`, `ADMIN_EMAILS`, `TRUST_PROXY`.
- Seller and tax: `COMPANY_LEGAL_NAME`, `COMPANY_ID`, `COMPANY_ADDRESS`, `COMPANY_EMAIL`, `COMPANY_VAT_ID`, `COMPANY_VAT_PAYER`, `VAT_RATE_BPS`.
- Catalogue and delivery: `SHIPPING_COUNTRIES`, `SHIPPING_RATES_JSON`, `PACKETA_FEED_API_KEY`, `PACKETA_API_PASSWORD`, `PACKETA_API_URL`, `PACKETA_SENDER_INDICATION`, `PACKETA_HOME_CARRIER_IDS_JSON`, `PACKETA_DEFAULT_WEIGHT_GRAMS`, `PACKETA_PARCEL_DIMENSIONS_MM_JSON`, `PACKETA_LABEL_FORMAT`.
- Email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `MAIL_REPLY_TO`, `PAYMENT_INSTRUCTIONS_CS`, `PAYMENT_INSTRUCTIONS_EN`.
- Legal and feature state: `TERMS_VERSION`, `PRIVACY_VERSION`, `PAYMENT_PROVIDER`, `CHECKOUT_ENABLED`.

`PAYMENT_PROVIDER` supports only `placeholder` in this scope. Startup fails closed with a safe error if checkout is enabled while required seller, shipping, session, SMTP, Packeta, payment-instruction, database, or storage configuration is missing. VAT ID remains optional only in non-VAT-payer mode. Public configuration never includes private values.

### Node production

- Use the active Node 22 LTS line compatible with the locked Nuxt and native SQLite dependencies. Install with `npm ci`, build with `npm run build`, and run `.output/server/index.mjs` behind an HTTPS reverse proxy.
- Enable SSR in the full config. Client-only viewer initialization stays behind mounted lifecycle or `ClientOnly`; server routes never import Three.js.
- Mount persistent storage for SQLite and generated invoices or labels. Run migrations as a controlled startup or release step with a backup. Use WAL, foreign keys, busy timeout, and one writer.
- Run exactly one application worker scheduler. Multiple web replicas require disabling all but one scheduler and a database architecture review before scaling.
- Back up the database and artifact directory consistently, monitor free space, and perform a restore exercise before launch. Health checks do not expose internals.
- Configure DNS and TLS for the production origin, update Google authorized origins, SMTP DNS records, and Packeta sender settings outside source control.
- Deploy by building from the lockfile, migrating, restarting, checking health, and exercising a small admin read flow. Roll back application and migrations together using a backup-compatible release.

### Static preview and GitHub Pages

Static generation uses a separate explicit preview configuration with `ssr: false`. It embeds a non-secret catalogue snapshot generated at build time for the configurator and local-cart display, labelled with its generation date and possible staleness. It may prerender the viewer, cart shell, checkout explainer, terms, and privacy in both languages. API-dependent areas show `Preview only: ordering and account operations require the shop server` in the active language. There is no mailto fallback and no fabricated order confirmation.

Dynamic order, invoice, email-preview, and admin routes are excluded from the static artifact or render a preview-unavailable explanation. GitHub Pages receives only the static preview. It cannot proxy feeds, keep credentials, execute jobs, protect dynamic invoices, or persist orders. Production links must point to the Node origin.

CI for each implementation change runs install, full Node build, and static preview generation. The final implementation may push the reviewed source branch to GitHub as requested; credentials, `.env`, database files, generated PDFs, labels, logs, `.output`, and `.nuxt` are never committed.

## 19. Verification and acceptance

No test files are introduced because the repository has no test suite. Verification is performed against the built deliverable with exercised API and browser flows.

### Build and static checks

1. Run `npm ci`, `npm run build`, and `npm run generate` successfully in their respective full and preview configurations.
2. Inspect `git status` and built artifacts. Confirm no credentials, database, logs, invoice PDFs, or labels are tracked or in the client bundle.
3. Scan tracked text for U+00B7 and U+22C5; the expected result is no matches. Inspect UI, email, invoice, and PDF rendering for equivalent separators.
4. Confirm no search route, search control, or `q` API parameter exists.
5. Run dependency audit and resolve release-blocking findings.

### Browser acceptance flows

- In Czech and English, configure a product, add two variants, change quantities, reload, and verify cart persistence and server-formatted prices.
- Verify keyboard-only configurator, cart, checkout, dialogs, language switch, admin, and invoice printing. Check mobile at 320 px, desktop, 200 percent zoom, reduced motion, and visible focus.
- Submit guest checkout for Z-Box, branch, and home address in each enabled country available in the test environment. Verify optional Google prefill never becomes required and every field remains editable.
- Verify invalid variant, stale price, inactive point, invalid postal code, quantity abuse, and stale feed produce safe localized errors and no order.
- Submit twice with one idempotency key and verify one order, one initial email, and one packet. A changed payload with the same key returns 409.
- Verify the placeholder takes no card data and leaves the order awaiting payment. Record manual payment, receive localized email, open the customer printable invoice, open the separate admin printable invoice through its `htmlUrl`, and download a valid Czech-character PDF. Confirm customer cookies cannot open the admin HTML route, admin cookies cannot open the customer HTML route, and unauthenticated admin HTML requests redirect to admin login.
- Open the management link, verify token removal and cookie access, and confirm order number alone, another order's cookie, revoked links, and logged-out sessions cannot read order or invoice data.
- In admin, reject a non-allowlisted Google account and incorrect audience. With an authorized account, filter orders without search, mark paid, create a Packeta packet, retrieve status and label, mark shipped, resend email, and observe every audit event.
- Simulate SMTP and Packeta read failures. Verify durable retry, admin-visible failure, no order rollback, and no duplicate email or packet. Simulate an explicit packet-creation timeout and verify it persists `possibly_dispatched` and enters reconciliation without retrying.
- Using an authorized Packeta test double, crash Node after upstream acceptance but before the local packet-ID commit. Restart and verify the persisted marker makes expired-lease recovery choose `reconciliation_required`, no second `createPacket` call occurs, and found reconciliation attaches the accepted identifiers, sets the recovered job `committed`, audits the action, and resumes tracking.
- Delay an upstream success until after its lease expires and expired-lease recovery has marked the job `failed` and shipment `error`. Release the success while attempt, `possibly_dispatched`, and absent-packet conditions still hold. Verify the stale worker's running-job, owner, lease-token, and lease-expiry assertions reject the commit; its error handler performs no writes; and packet ID, job status, shipment status, both errors, and both versions remain in their recovered states. Then verify found reconciliation attaches the packet atomically, clears both errors, sets the recovered job `committed`, and queues synchronization.
- Force a local database-write failure after upstream acceptance but before the packet-ID commit. Verify best-effort or expired-lease recovery again prevents requeue and requires reconciliation, then attach those accepted identifiers through found reconciliation without another upstream creation.
- For a separate uncertain dispatch where the authorized Packeta check confirms no packet exists, reconcile as not-found. Verify the old marked job remains audit history, the attempt increments, exactly one new `not_dispatched` job is eligible from `processing`, and the stale attempt cannot write results.
- Stop and restart Node during queued work. Verify orders persist and ordinary jobs recover without duplication. For packet creation, restart before the dispatch marker and verify safe requeue, then restart after the marker and verify reconciliation instead of requeue.
- Recover a lost management link, verify the generic response and new email, and confirm every earlier token row is revoked and every earlier generation fails both exchange and cookie access while the new generation works. Repeat through admin revocation and verify that no new email token can be minted with an old generation during concurrent revocation.
- Open the static preview and verify browsing works while quote, order, tracking, invoice, and admin actions clearly report server-only availability.

### API and operations checks

Exercise every route with expected success and failure status codes using local API requests and inspect the SQLite rows. Verify totals in minor units, invoice sequence and immutability, legal-version snapshots, session expiry, CSRF, Origin checks, rate limits, no-store headers, and response redaction.

Use Packeta's non-production or explicitly authorized test workflow to validate box, branch, and home-carrier attributes, packet status, tracking history, and both applicable label paths. Do not create live parcels merely for verification. Use a controlled SMTP inbox to inspect both languages, HTML and plain text, attachments, secure links, SPF, DKIM, and DMARC results.

Production acceptance requires a backup restore exercise, a successful Node restart, current legal and accounting review, confirmed prices and shipping rates, and an owner-approved transition from placeholder to any future real payment provider.

## 20. Implementation boundaries

Independent implementation workers can proceed in these slices after the plan is approved:

1. **Foundation:** runtime configuration, full and preview build modes, Drizzle schema and migrations, shared types, localization shell, design tokens, and middle-dot cleanup.
2. **Storefront:** catalogue and quote APIs, configurator binding, persistent cart, bilingual checkout, Packeta point presentation, order access, confirmation, and tracking.
3. **Order operations:** transactional order creation, state machine, admin Google sessions, admin queue and details, idempotency, audit, and security middleware.
4. **Fulfilment:** feed and carrier synchronization, packet adapter, durable jobs, tracking synchronization, and protected labels.
5. **Documents and communication:** invoice snapshots and rendering, SMTP templates and delivery log, admin previews, email automation, and recovery.
6. **Release:** terms and privacy updates, accessibility and security review, all acceptance flows, Node deployment, static preview, backup verification, and requested GitHub push.

Builder-level choices such as component file names, internal helper decomposition, CSS values, PDF layout details, and exact migration locking implementation may follow existing project conventions. They must not change the public routes, API shapes, state transitions, security controls, credential boundaries, or static-preview limitations recorded here.
