<script setup lang="ts">
const props = defineProps<{
  open: boolean
  title: string
  orderNumber: string
  consequence: string
  confirmLabel: string
  pending: boolean
  error?: string | null
}>()
const emit = defineEmits<{ close: [], confirm: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const descriptionId = useId()
const errorId = useId()
let trigger: HTMLElement | null = null

watch(() => props.open, async (open) => {
  await nextTick()
  if (open && !dialog.value?.open) {
    trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.value?.showModal()
  } else if (!open && dialog.value?.open) {
    dialog.value.close()
  }
}, { immediate: true })

onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})

function closed(): void {
  emit('close')
  nextTick(() => trigger?.focus({ preventScroll: true }))
}
</script>

<template>
  <dialog
    ref="dialog"
    class="confirm-dialog"
    :aria-labelledby="titleId"
    :aria-describedby="`${descriptionId}${error ? ` ${errorId}` : ''}`"
    @close="closed"
    @cancel="pending && $event.preventDefault()"
  >
    <h2 :id="titleId">{{ title }}</h2>
    <p :id="descriptionId">Order <strong>{{ orderNumber }}</strong>. {{ consequence }}</p>
    <div class="dialog-fields"><slot /></div>
    <p v-if="error" :id="errorId" class="dialog-error" role="alert">{{ error }}</p>
    <div class="dialog-actions">
      <button type="button" class="secondary-button" :disabled="pending" @click="dialog?.close()">Back</button>
      <button type="button" class="primary-button" :disabled="pending" @click="emit('confirm')">
        {{ pending ? 'Working…' : confirmLabel }}
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.confirm-dialog{width:min(34rem,calc(100% - 2rem));max-height:calc(100dvh - 2rem);overflow:auto}
.confirm-dialog h2{margin:0 0 1rem;font-size:1.5rem;font-weight:400}
.confirm-dialog p{line-height:1.6}
.dialog-fields{display:grid;gap:1rem;margin-block:1rem}
.dialog-actions{display:flex;justify-content:flex-end;gap:.75rem;flex-wrap:wrap;margin-top:1.5rem}
.dialog-error{padding:.75rem;border-left:3px solid var(--danger);background:var(--danger-surface);color:var(--danger)}
@media(max-width:480px){.dialog-actions{flex-direction:column}.dialog-actions button{width:100%}}
</style>
