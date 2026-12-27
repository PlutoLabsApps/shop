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
  const presented = presentLegalDocument(getLegalDocument('privacy', locale.value), seller)
  if (vatId) {
    presented.sections[0]?.paragraphs.push(locale.value === 'cs' ? `DIČ: ${vatId}.` : `VAT ID: ${vatId}.`)
  }
  return presented
})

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

      <nav :aria-label="locale === 'cs' ? 'Obsah zásad ochrany osobních údajů' : 'Privacy policy contents'">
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
          <p v-if="section.id === 'rights'">
            <a class="inline-link" href="https://uoou.gov.cz" target="_blank" rel="noopener noreferrer">Úřad pro ochranu osobních údajů</a>
          </p>
        </section>
      </div>

      <div class="privacy-footer">
        <p>{{ locale === 'cs' ? 'Kontakt pro soukromí:' : 'Privacy contact:' }} <a class="inline-link" :href="`mailto:${seller.email}`">{{ seller.email }}</a></p>
        <NuxtLink class="inline-link" :to="localizedPath('/terms', locale)">
          {{ locale === 'cs' ? 'Obchodní podmínky' : 'Terms and conditions' }}
        </NuxtLink>
      </div>
    </div>
  </main>
</template>
