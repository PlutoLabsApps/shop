<script setup lang="ts">
import { getLegalDocument, presentLegalDocument } from '../content/legal'

const { locale, localizedPath } = useLocale()
const configuredSeller = useRuntimeConfig().public.seller
const seller = {
  legalName: configuredSeller.legalName?.trim() || 'Pluto Labs s.r.o.',
  companyId: configuredSeller.companyId?.trim() || '22573968',
  address: configuredSeller.address?.trim() || 'Římská 1240/39, 120 00 Praha 2',
  email: configuredSeller.email?.trim() || 'info@plutolabs.app',
}
const vatId = configuredSeller.vatId?.trim() || ''
const document = computed(() => {
  const presented = presentLegalDocument(getLegalDocument('terms', locale.value), seller)
  if (vatId) {
    presented.sections[0]?.paragraphs.push(locale.value === 'cs' ? `DIČ: ${vatId}.` : `VAT ID: ${vatId}.`)
  }
  return presented
})
const withdrawal = reactive({
  orderNumber: '',
  orderDate: '',
  receivedDate: '',
  name: '',
  address: '',
  email: '',
})
function pragueCalendarDate(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: 'year' | 'month' | 'day') => parts.find((candidate) => candidate.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

const withdrawalHref = computed(() => {
  const cs = locale.value === 'cs'
  const lines = cs ? [
    `Příjemce: ${seller.legalName}, ${seller.address}, ${seller.email}`,
    'Tímto oznamuji, že odstupuji od kupní smlouvy.',
    `Číslo objednávky: ${withdrawal.orderNumber}`,
    `Datum objednání: ${withdrawal.orderDate}`,
    `Datum převzetí: ${withdrawal.receivedDate}`,
    `Jméno spotřebitele: ${withdrawal.name}`,
    `Adresa spotřebitele: ${withdrawal.address}`,
    `E-mail spotřebitele: ${withdrawal.email}`,
    `Datum: ${pragueCalendarDate()}`,
  ] : [
    `Recipient: ${seller.legalName}, ${seller.address}, ${seller.email}`,
    'I hereby give notice that I withdraw from the purchase contract.',
    `Order number: ${withdrawal.orderNumber}`,
    `Order date: ${withdrawal.orderDate}`,
    `Receipt date: ${withdrawal.receivedDate}`,
    `Consumer name: ${withdrawal.name}`,
    `Consumer address: ${withdrawal.address}`,
    `Consumer email: ${withdrawal.email}`,
    `Date: ${pragueCalendarDate()}`,
  ]
  const subject = cs ? `Odstoupení od smlouvy ${withdrawal.orderNumber}` : `Withdrawal from contract ${withdrawal.orderNumber}`
  return `mailto:${seller.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
})

function submitWithdrawal(): void {
  window.location.href = withdrawalHref.value
}

useHead(() => ({
  title: `${document.value.title} — Sololit`,
  meta: [{ name: 'description', content: document.value.description }],
}))
</script>

<template>
  <main id="shop-flow">
    <div class="shop-page privacy-page">
      <header class="page-header">
        <p class="flow-kicker">{{ locale === 'cs' ? 'Právní informace' : 'Legal' }}</p>
        <h1 id="page-heading" class="page-heading" data-page-heading tabindex="-1">{{ document.title }}</h1>
        <p class="page-intro">{{ document.description }}</p>
        <p class="privacy-updated">{{ locale === 'cs' ? 'Verze' : 'Version' }}: {{ document.version }}</p>
      </header>

      <nav :aria-label="locale === 'cs' ? 'Obsah obchodních podmínek' : 'Terms contents'">
        <ul>
          <li v-for="section in document.sections" :key="section.id">
            <a class="inline-link" :href="`#${section.id}`">{{ section.heading }}</a>
          </li>
        </ul>
      </nav>

      <div class="privacy-content">
        <section
          v-for="section in document.sections"
          :id="section.id"
          :key="section.id"
          class="privacy-section"
          :aria-labelledby="`${section.id}-heading`"
        >
          <h2 :id="`${section.id}-heading`">{{ section.heading }}</h2>
          <p v-for="paragraph in section.paragraphs" :key="paragraph">{{ paragraph }}</p>
          <ul v-if="section.bullets">
            <li v-for="bullet in section.bullets" :key="bullet">{{ bullet }}</li>
          </ul>
          <p v-if="section.id === 'conformity'">
            <NuxtLink class="inline-link" :to="localizedPath('/reklamace', locale)">
              {{ locale === 'cs' ? 'Přejít na stránku reklamací a reklamační formulář' : 'Go to the complaints page and claim form' }}
            </NuxtLink>
          </p>

          <form v-if="section.id === 'withdrawal'" class="form-section" @submit.prevent="submitWithdrawal">
            <fieldset>
              <legend class="sr-only">{{ locale === 'cs' ? 'Vzorový formulář odstoupení od smlouvy' : 'Model withdrawal form' }}</legend>
              <div class="field-grid">
                <div class="field field-full">
                  <label for="withdrawal-order-number">{{ locale === 'cs' ? 'Číslo objednávky' : 'Order number' }}</label>
                  <input id="withdrawal-order-number" v-model.trim="withdrawal.orderNumber" name="orderNumber" required>
                </div>
                <div class="field">
                  <label for="withdrawal-order-date">{{ locale === 'cs' ? 'Datum objednání' : 'Order date' }}</label>
                  <input id="withdrawal-order-date" v-model="withdrawal.orderDate" name="orderDate" type="date" required>
                </div>
                <div class="field">
                  <label for="withdrawal-receipt-date">{{ locale === 'cs' ? 'Datum převzetí' : 'Receipt date' }}</label>
                  <input id="withdrawal-receipt-date" v-model="withdrawal.receivedDate" name="receivedDate" type="date" required>
                </div>
                <div class="field field-full">
                  <label for="withdrawal-name">{{ locale === 'cs' ? 'Jméno spotřebitele' : 'Consumer name' }}</label>
                  <input id="withdrawal-name" v-model.trim="withdrawal.name" name="name" autocomplete="name" required>
                </div>
                <div class="field field-full">
                  <label for="withdrawal-address">{{ locale === 'cs' ? 'Adresa spotřebitele' : 'Consumer address' }}</label>
                  <input id="withdrawal-address" v-model.trim="withdrawal.address" name="address" autocomplete="street-address" required>
                </div>
                <div class="field field-full">
                  <label for="withdrawal-email">{{ locale === 'cs' ? 'E-mail spotřebitele' : 'Consumer email' }}</label>
                  <input id="withdrawal-email" v-model.trim="withdrawal.email" name="email" type="email" autocomplete="email" required>
                </div>
              </div>
              <p>{{ locale === 'cs'
                ? 'Odesláním formuláře otevřete připravený e-mail s oznámením o odstoupení. Před odesláním jej zkontrolujte a odešlete ve své e-mailové aplikaci. Tato stránka sama nic neodesílá.'
                : 'Submitting this form opens a prepared withdrawal email. Review and send it in your email application. This page itself sends nothing.' }}</p>
              <button type="submit" class="primary-button">{{ locale === 'cs' ? 'Připravit e-mail k odstoupení' : 'Prepare withdrawal email' }}</button>
            </fieldset>
          </form>
        </section>
      </div>

      <div class="privacy-footer">
        <p>{{ locale === 'cs' ? 'Podpora:' : 'Support:' }} <a class="inline-link" :href="`mailto:${seller.email}`">{{ seller.email }}</a></p>
        <NuxtLink class="inline-link" :to="localizedPath('/privacy-policy', locale)">
          {{ locale === 'cs' ? 'Zásady ochrany osobních údajů' : 'Privacy policy' }}
        </NuxtLink>
      </div>
    </div>
  </main>
</template>
