<script setup lang="ts">
const { locale, setLocale, t } = useLocale()
</script>

<template>
  <div class="locale-switcher" role="group" :aria-label="t('localeSwitcher')">
    <button
      type="button"
      lang="cs"
      :aria-pressed="locale === 'cs'"
      @click="setLocale('cs')"
    >
      {{ t('languageCs') }}
    </button>
    <button
      type="button"
      lang="en"
      :aria-pressed="locale === 'en'"
      @click="setLocale('en')"
    >
      {{ t('languageEn') }}
    </button>
  </div>
</template>
