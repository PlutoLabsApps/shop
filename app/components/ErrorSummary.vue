<script setup lang="ts">
const props = defineProps<{
  title: string
  errors: Array<{ message: string, fieldId?: string }>
}>()
const summary = ref<HTMLElement | null>(null)

watch(() => props.errors.length, async (length, previous) => {
  if (length > 0 && length !== previous) {
    await nextTick()
    summary.value?.focus({ preventScroll: true })
  }
})

function focusField(fieldId: string): void {
  document.getElementById(fieldId)?.focus({ preventScroll: false })
}
</script>

<template>
  <section v-if="errors.length" ref="summary" class="error-summary" role="alert" tabindex="-1" :aria-label="title">
    <h2>{{ title }}</h2>
    <ul>
      <li v-for="error in errors" :key="`${error.fieldId || 'form'}-${error.message}`">
        <a v-if="error.fieldId" :href="`#${error.fieldId}`" @click="focusField(error.fieldId)">{{ error.message }}</a>
        <span v-else>{{ error.message }}</span>
      </li>
    </ul>
  </section>
</template>
