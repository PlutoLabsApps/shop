<script setup lang="ts">
const props = defineProps<{ generatedAt: string }>()
const { locale, t } = useLocale()
const formattedDate = computed(() => {
  const date = new Date(props.generatedAt)
  if (Number.isNaN(date.getTime())) return props.generatedAt
  return new Intl.DateTimeFormat(locale.value === 'cs' ? 'cs-CZ' : 'en-CZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Prague',
  }).format(date)
})
</script>

<template>
  <aside class="preview-notice" :aria-label="t('previewNotice')">
    <strong>{{ t('previewNotice') }}</strong>
    <p>{{ t('previewServerOnly') }}</p>
    <p>{{ t('previewGenerated').replace('{date}', formattedDate) }}</p>
  </aside>
</template>
