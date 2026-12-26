<script setup>
useHead({ title: 'Privacy policy — Sololit' })

onMounted(() => {
  document.getElementById('privacy-title')?.focus({ preventScroll: true })
})
</script>

<template>
  <main id="shop-flow">
    <header class="shop-topbar">
      <NuxtLink to="/" class="shop-brand" aria-label="Sololit configurator home">Sololit</NuxtLink>
      <NuxtLink to="/" class="back-link">← Back to configurator</NuxtLink>
    </header>

    <section class="shop-page privacy-page" aria-labelledby="privacy-title">
      <div class="privacy-header">
        <p class="flow-kicker">Legal</p>
        <h1 class="flow-title" id="privacy-title" tabindex="-1">Privacy policy</h1>
        <p class="flow-copy">
          This policy explains what personal data Pluto Labs collects when you use the Sololit shop at
          <a href="https://shop.plutolabs.app" class="inline-link">shop.plutolabs.app</a>,
          why we use it, who receives it, and the rights you have under the EU General Data Protection Regulation (GDPR).
        </p>
        <p class="privacy-updated">Last updated: 27 December 2026</p>
      </div>

      <div class="privacy-content">
        <section class="privacy-section" aria-labelledby="privacy-controller">
          <h2 id="privacy-controller">1. Data controller and contact</h2>
          <p>
            The data controller is <strong>Pluto Labs</strong>, operator of the Sololit online shop at shop.plutolabs.app.
            For any privacy question, request, or complaint, contact us at
            <a href="mailto:info@plutolabs.app" class="inline-link">info@plutolabs.app</a>.
          </p>
        </section>

        <section class="privacy-section" aria-labelledby="privacy-data">
          <h2 id="privacy-data">2. Personal data we process and purposes</h2>

          <h3>Placing and fulfilling an order</h3>
          <p>
            When you check out, we process your first name, last name, email address, phone number, and shipping address
            (street and house number, optional apartment or floor, city, postal code, and country), together with your order details
            (MacBook model, Alcantara colour, and price).
          </p>
          <p>
            Right now, checkout prepares an order summary and lets you send it to us from your own email app to
            <a href="mailto:info@plutolabs.app" class="inline-link">info@plutolabs.app</a>; payment and delivery are then confirmed by email.
            We use these details to handle your order, arrange payment, deliver your parcel, and handle warranty or complaint claims.
          </p>
          <p class="privacy-basis">
            Legal basis: GDPR Art. 6(1)(b) — taking steps at your request before entering a contract and performing a contract with you.
          </p>

          <h3>Payment processing</h3>
          <p>
            Online card and electronic payments are handled by an external payment processor as payments are enabled in checkout
            (until then, payment details are arranged directly by email). The payment processor processes your payment credentials
            and transaction data to execute the payment and prevent fraud. We receive confirmation of the payment status and basic
            transaction details; we do not store full payment card numbers.
          </p>
          <p class="privacy-basis">
            Legal basis: GDPR Art. 6(1)(b) — performance of a purchase contract; where applicable, GDPR Art. 6(1)(c) — legal obligations
            related to payment security and accounting.
          </p>

          <h3>Delivery via Zásilkovna (Packeta)</h3>
          <p>
            Parcels are delivered through Zásilkovna (Packeta). For delivery, the recipient's name, phone number, email address,
            and delivery address — or the selected Zásilkovna pickup point — are shared with Zásilkovna so it can deliver the parcel,
            send shipping status and pickup notifications, and handle delivery-related claims.
          </p>
          <p class="privacy-basis">
            Legal basis: GDPR Art. 6(1)(b) — performance of a purchase contract, including delivery of goods.
          </p>

          <h3>Optional sign-in with Google</h3>
          <p>
            You can check out as a guest without a Google account. If you choose “Continue with Google”, Google's sign-in popup asks
            for your permission to share your name, email address, saved addresses, and phone numbers from your Google account.
            We read this information solely to prefill the checkout form, and you can review, edit, or clear every field before sending an order.
            Signing out revokes the Google access token and removes the saved session from this browser tab.
          </p>
          <p class="privacy-basis">
            Legal basis: GDPR Art. 6(1)(a) — your consent, which you give through Google's permission prompt and may withdraw at any time by signing out.
          </p>

          <h3>Customer support and communication</h3>
          <p>
            When you email us at info@plutolabs.app, we process your email address, name (if provided), and the content of your message
            and our reply so we can respond to your questions and resolve any issues.
          </p>
          <p class="privacy-basis">
            Legal basis: GDPR Art. 6(1)(b) (pre-contractual and contractual communication) and Art. 6(1)(f) (our legitimate interest in handling customer enquiries).
          </p>

          <h3>Technical operation of the website</h3>
          <p>
            Our web hosting provider may record standard technical server logs (such as IP address, browser user agent, requested pages,
            and timestamps) to deliver the site securely and prevent abuse. Our 3D viewer models, textures, and fonts are served directly
            from the same website and do not require any personal profile.
          </p>
          <p class="privacy-basis">
            Legal basis: GDPR Art. 6(1)(f) — our legitimate interest in the secure and reliable operation of the website.
          </p>
        </section>

        <section class="privacy-section" aria-labelledby="privacy-browser">
          <h2 id="privacy-browser">3. Browser storage and cookies</h2>
          <ul>
            <li>
              <strong>Checkout form:</strong> what you type into the checkout form is kept in memory in your browser page and is not uploaded
              to a shop backend database. It is sent to us only when you click “Send order by email”, which opens your own email client.
              Closing or reloading the page clears the unsaved form entries.
            </li>
            <li>
              <strong>Google session storage:</strong> if you sign in with Google, we store your temporary Google session (access token, expiry time,
              basic profile, and any returned addresses and phone numbers) in your browser's <code>sessionStorage</code> under the key
              <code>plutolabs.google.session</code>. It is used only to keep you signed in while you complete checkout and is deleted when you
              sign out, when the token expires, or when the browser tab session ends.
            </li>
            <li>
              <strong>Cookies:</strong> the shop itself does not set advertising, analytics, or tracking cookies. If you use Google sign-in,
              the Google Identity Services script is loaded from <code>accounts.google.com</code>, and Google may process technical data or
              set its own cookies under its own privacy policy.
            </li>
          </ul>
        </section>

        <section class="privacy-section" aria-labelledby="privacy-recipients">
          <h2 id="privacy-recipients">4. Who receives your personal data</h2>
          <p>We share personal data only with parties needed to run the shop and fulfil your order:</p>
          <ul>
            <li><strong>GitHub Pages (GitHub, Inc.)</strong> — hosts this static website and processes technical server logs.</li>
            <li><strong>Google LLC</strong> — provides Google sign-in (only if you choose it) and, if you use Gmail or another provider to send your order email, email transmission services.</li>
            <li><strong>Payment processor</strong> — processes online payments when this checkout option is enabled.</li>
            <li><strong>Zásilkovna (Packeta)</strong> — carrier and pickup-point network that receives recipient and delivery details to deliver your parcel.</li>
            <li><strong>Public authorities</strong> — tax, accounting, or other authorities where disclosure is required by Czech or EU law.</li>
          </ul>
          <p>We never sell your personal data, and we do not use it for automated decision-making or profiling that produces legal effects on you.</p>
        </section>

        <section class="privacy-section" aria-labelledby="privacy-transfers">
          <h2 id="privacy-transfers">5. Transfers outside the European Economic Area</h2>
          <p>
            Service providers such as Google (for Google sign-in) or email providers may process data on servers outside the European Economic Area,
            including in the United States. Where that happens, transfers rely on appropriate safeguards recognised by GDPR, such as an adequacy decision
            (including the EU–US Data Privacy Framework where the provider participates in it) or the European Commission's Standard Contractual Clauses.
          </p>
        </section>

        <section class="privacy-section" aria-labelledby="privacy-retention">
          <h2 id="privacy-retention">6. How long we keep data</h2>
          <ul>
            <li><strong>Order and contract data:</strong> for the duration of the contract and afterwards for the period needed to handle warranty claims and statutory liability (typically up to 2–5 years depending on the claim), and for accounting and tax records for the period required by Czech law (up to 10 years where applicable).</li>
            <li><strong>Delivery data shared with Zásilkovna:</strong> retained by the carrier for the period needed for delivery and carrier liability under its own legal obligations.</li>
            <li><strong>Support emails not linked to an order:</strong> kept only for as long as needed to resolve your enquiry and for a reasonable follow-up period, then deleted.</li>
            <li><strong>Google session in your browser:</strong> kept in <code>sessionStorage</code> until you sign out, the token expires (normally within an hour), or you close the browser tab session.</li>
          </ul>
        </section>

        <section class="privacy-section" aria-labelledby="privacy-rights">
          <h2 id="privacy-rights">7. Your rights</h2>
          <p>Under the GDPR you have the right to:</p>
          <ul>
            <li>request access to the personal data we hold about you and receive a copy of it;</li>
            <li>ask us to correct inaccurate or incomplete data;</li>
            <li>ask us to delete your personal data (where no overriding legal obligation requires us to keep it, such as accounting law);</li>
            <li>ask us to restrict how we use your data;</li>
            <li>receive the data you provided to us in a structured, commonly used, machine-readable format (data portability);</li>
            <li>object to processing based on our legitimate interest (GDPR Art. 6(1)(f));</li>
            <li>withdraw your consent at any time (for example by signing out of Google), without affecting the lawfulness of processing before withdrawal.</li>
          </ul>
          <p>
            To exercise any of these rights, email
            <a href="mailto:info@plutolabs.app" class="inline-link">info@plutolabs.app</a>.
            We respond without undue delay and within one month at the latest.
            You also have the right to lodge a complaint with a data protection supervisory authority — in the Czech Republic, the
            <a href="https://uoou.gov.cz" target="_blank" rel="noopener noreferrer" class="inline-link">Office for Personal Data Protection (ÚOOÚ)</a> — or with the authority in the EU country where you live or work.
          </p>
        </section>

        <section class="privacy-section" aria-labelledby="privacy-changes">
          <h2 id="privacy-changes">8. Changes to this policy</h2>
          <p>
            We may update this policy when the shop changes — for example when online payment processing and Zásilkovna pickup-point selection
            are fully integrated into checkout. The current version will always be published on this page with its “Last updated” date.
          </p>
        </section>
      </div>

      <div class="privacy-footer">
        <NuxtLink to="/checkout" class="back-link">← Back to checkout</NuxtLink>
      </div>
    </section>
  </main>
</template>
