# Sidebar and checkout choice design

Date: 2026-12-28
Status: Approved (auto mode)
Scope: Customer storefront shell, checkout contact step, shared bilingual copy and styles.

## 1. Alternatives considered

1. Top navigation with an external or popover menu: keeps the existing header bar, which conflicts with the explicit request to remove the top banner, header, and footer. Also adds a second navigation surface distinct from the page shell.
2. Modal-only navigation on every viewport: keeps navigation hidden behind a menu button even on wide desktop screens, adding a click to every navigation action and hiding cart state and language switching.
3. Integrated persistent sidebar on desktop with a modal drawer on narrow viewports (selected): one coherent shell combining brand, navigation, cart count, language switcher, and legal links; navigation and content sit side by side on wide screens and the same navigation tree becomes an on-demand modal drawer on narrow screens.

## 2. Constraints

- No top language-suggestion banner, no `ShopHeader`, and no `ShopFooter` markup rendered in `app.vue`.
- Desktop breakpoint is `1024px`. Storefront chrome is excluded on `/admin` and `/en/admin` paths (and all subpaths); protected standalone invoice HTML is served by server routes outside the Vue app and therefore never gains storefront chrome. Admin pages already hide legacy `.shop-header` / `.shop-footer` selectors, and those elements will no longer exist.
- Preserve the 3D viewer's `body.shop-open` and `window.__viewer.setSuspended` lifecycle, `#stage` and `#control-card` geometry, and responsive sheet behavior at desktop and 320px / 390px widths.
- Never use middle-dot characters (`U+00B7`). No new dependencies, credentials, or test files in the repository.
- Content Security Policy for Google Identity Services on `/checkout` and `/en/checkout` is owned by mission M14. `useGoogleAuth.ts` stays unchanged. Isolated Google OAuth tests use Chrome CDP CSP bypass plus intercepted mock GIS, userinfo, tokeninfo, and People API responses; live external OAuth verification is deferred to integration after M14 merges.

## 3. Selected storefront shell design

- `app.vue` renders a skip link, `<ShopSidebar>` (only for customer routes), a small mobile menu button bar (only for customer routes), a content wrapper holding `<ViewerConfigurator>` and `<NuxtPage>`, and a backdrop element while the drawer is open.
- Desktop (`min-width: 1024px`): `.shop-shell` is a two-column CSS grid (`16rem` sidebar, `minmax(0, 1fr)` content). `<aside class="shop-sidebar">` is sticky at `top: 0` with `height: 100dvh` and its own vertical overflow. It contains:
  - Brand / home link (`localizedPath('/', locale)`).
  - One `<nav :aria-label="t('primaryNavigation')">` tree with a `<ul>` of links: Cart with item-count badge and Track order (`localizedPath('/track', locale)`). Active links use `aria-current="page"` styling (NuxtLink emits `aria-current="page"` automatically, plus a non-color left-border indicator).
  - `<LocaleSwitcher>` language group.
  - Legal `<nav :aria-label="t('legalNavigation')">` with Terms and Privacy links.
- Mobile (`max-width: 1023.98px`): the sidebar is hidden with `display: none` when closed, so there is a single navigation tree in the DOM and accessibility tree at all times. When opened it is `position: fixed` at `z-index` above the viewer control card and mobile bar, sized `min(20rem, 85vw)` with `height: 100dvh` and internal scrolling, alongside a fixed backdrop.
- Drawer accessibility (Modern Web Guidance drawer fallback for an element that is also a sidebar):
  - Trigger button has `aria-controls` pointing at the sidebar id and `aria-expanded` reflecting drawer state, with a decorative inline SVG menu icon (`aria-hidden="true"`) and accessible label.
  - On open: set `role="dialog"`, `aria-modal="true"`, and an accessible label on the `<aside>`; mark the sibling content wrapper (containing mobile bar, viewer, and page) `inert`; lock body scroll; focus the drawer's explicit Close button (`autofocus` equivalent via programmatic `.focus()`).
  - On close: clear `inert`, restore body overflow, remove dialog ARIA overrides, close the drawer, and restore focus to the menu trigger button (`focus({ preventScroll: true })`).
  - Escape (`keydown` on document while open), backdrop click (light dismiss), explicit Close button, route change (`route.fullPath` watch), and switching to a `>=1024px` media query all converge on the same close path. Focus restoration is skipped on route-change navigation so `app.vue`'s existing route-change heading focus is not fought.
  - Reduced motion is respected via the existing `prefers-reduced-motion` global rule.
- `main.css` viewer geometry updates: on desktop `.shop-shell.is-viewer` gives `#viewer` `height: 100dvh` and `min-height: 36rem` inside the content column (`min-width: 0`); `#stage` keeps `inset: 0 360px 0 0` on desktop. On mobile `#viewer` keeps `min-height: 100dvh` with `height: 100dvh` (no header subtraction) and `#stage` bottom inset above the bottom sheet. Existing viewer height rules that subtracted header/footer height (`calc(100dvh - 10rem)`, `calc(100dvh - 9rem)`) are replaced with `100dvh`.

## 4. Checkout contact account choice

Owned by `ContactBillingStep.vue` (no changes needed to server order payloads):

- Account mode type: `'google' | 'guest'`. Stored tokenlessly in `sessionStorage` under key `plutolabs.checkout.accountMode.v1` with the JSON string or plain string value `'google'` or `'guest'` only. Never write `accessToken`, Google profile, or OAuth responses to session storage keys owned by checkout. Google session tokens remain solely managed by `useGoogleAuth` under its own key.
- Initial render when no stored mode is present: a choice region (grouped with `<fieldset>` and `<legend>` or `role="group"` with `aria-labelledby`) with two explicit cards/buttons:
  1. Sign in with Google: calls existing `loginWithGoogle()`, then prefills via the existing `profileToShippingFields()` + `mergePrefillFields()` merge (preserving manual edits made before prefill and re-prefills). On success sets mode `'google'` and shows the editable contact/billing form.
  2. Continue as guest (without creating an account): sets mode `'guest'` without calling Google and opens the same editable form.
- Choice button labels use `type="button"` so they never submit the checkout form. Buttons show loading state (`:disabled="googleLoading"`) with status text while Google login runs.
- Google failure (`loginWithGoogle()` resolves `null` or prefill yields no profile fields): stay on the choice screen (or on the form if returning via change-mode), announce error via `role="alert"` with clear inline message and `copy.googleError` fallback text, and show two explicit actions: Retry Google sign-in and Continue as guest. Manual checkout is never blocked by a Google failure. Also surface `googleError` details in localized, non-blocking copy.
- Persisted mode restore: on setup/mount, read `sessionStorage` and validate strictly against `'google'` or `'guest'`; invalid or unavailable storage falls back to the initial choice screen. If restored mode is `'google'` and a valid Google session is already restored (`restoreSession()`), the form opens directly with a signed-in status strip; if mode is `'google'` but session is absent (for example after reload without Google session, or after Google sign-out), open the editable form without blocking and show a non-blocking notice with Sign in with Google and Guest mode actions so typed fields stay visible and editable.
- Changing mode: while the form is visible, a mode action bar offers "Change sign-in option" (returns to the two-card choice without clearing `form` fields or `previousPrefill`), plus "Sign out of Google" when signed in. `logoutGoogle()` is called directly and never mutates `form`; the form stays mounted and editable after sign-out. In guest mode the form shows a guest indicator and can still switch back to Google via the change action.
- Form fields, `autocomplete` tokens, validation (`validateContact`), and step focus management (`contactNext` in `checkout.vue`) remain unchanged. `checkout.vue` already focuses `#contact-step-heading` on step transitions; initial choice heading is focusable (`tabindex="-1"`) without stealing focus on mount.

## 5. Delivery, order flow, token safety, bilingual copy

- `useCheckout.ts` order creation, server quote, shipping rates, `packeta_box` (Z-Box), `packeta_branch` (pickup branch), and `packeta_address` (home delivery) handling, idempotency key, and `resetAfterPurchase` remain unchanged. `plutolabs.checkout.v1` continues to contain only `form`, `delivery`, `quote`, and `idempotencyKey` (no Google token or profile).
- Add matching keys in `app/i18n/cs.ts` and `app/i18n/en.ts` for menu, close menu, track order, and sidebar labels; add matching keys in `customerCopy.ts` for both Czech and English covering choice cards, Google sign-in/retry/failure, guest continuation, mode switching, and Google sign-out notices. TypeScript `Record<MessageKey, string>` and `Record<CustomerMessageKey, string>` enforce bilingual parity at compile time.

## 6. Verification plan

- Write and commit this design document before UI code commits.
- Run `nuxi typecheck` and compare against pre-change baseline errors; run `npm run build` and static `npm run generate`.
- Run a local Nuxt node server with migrated and seeded temporary SQLite database, checkout enabled, and seeded Packeta box and branch points. Use Chromium via CDP (real browser) at desktop (`1280x900` or `1440x900`), `390x844`, and `320x740` to verify:
  - No header, footer, or language banner; sticky sidebar >= 1024px; single nav landmark tree; drawer Escape, backdrop dismiss, close button, route change, `inert` background, focus restoration, and no horizontal overflow.
  - 3D viewer canvas geometry and absence of console errors on `/` and `/en`.
  - Guest flow from choice through contact form, all three delivery methods (Z-Box point selection, branch point selection, home address), review quote totals, and full token-free order submission reaching the protected order confirmation page.
  - Google choice success (mocked GIS + userinfo + People responses via CDP interception with `Page.setBypassCSP`) prefilling editable fields; delayed response keeps button disabled then completes; failure/cancel shows retry and guest actions and guest path still completes; session storage contains no Google token outside the Google session key; sign-out preserves typed field values.
  - `/admin/login` and `/admin/orders` render without storefront sidebar or menu button.
  - Static preview (`npm run generate`) renders with preview notice and no broken chrome.

## 7. Verification results (2026-12-28)

- Typecheck (`nuxi typecheck` with local devDependencies via `npm ci`): zero errors in owned files; the same 10 pre-existing `server/services/*` errors occur on base commit `5c1dfd8`.
- Builds: `npm run build` (20 prerendered routes) and `npm run generate` both pass. Static output served over local HTTP verified in Chromium with zero page errors and preview notice intact.
- Real Chromium (161) browser evidence: 132/132 checks pass in the main suite plus 8/8 viewer geometry/drawer checks at desktop `1440x900` and mobile `390x844`, and drawer/overflow checks at `320x740`.
- Real server order flow: three guest orders (Z-Box `packeta_box` 79 CZK shipping, branch `packeta_branch` 89 CZK, home `packeta_address` 119 CZK) and one Google-mode order persisted to SQLite and redirected to protected order confirmation pages. Server 3 orders/minute per-IP `order_create` rate limit was observed working as designed during combined testing.
- Google OAuth isolated tests used Chrome CDP `Page.setBypassCSP` and Playwright request interception of GIS script, userinfo, tokeninfo, and People endpoints (with CORS preflight handling): delayed login loading state, profile and address/phone prefill, manual edit preservation on retry, tokenless mode persistence, absence of token in checkout storage and order payload/headers, Google sign-out preserving typed fields, and failure alert offering retry and guest continuation all pass. Live external Google OAuth and CSP on `/checkout` remain owned by M14 and are deferred to post-M14 integration.
- Modern Web Guidance (`navigation-drawer`, `navbar`, `dialog`, `forms`) informed the single navigation tree, non-popover dual sidebar/drawer modality with `inert` background and explicit Tab/Shift+Tab wrap, visible labels, button types, and focus placement on step and mode transitions.
