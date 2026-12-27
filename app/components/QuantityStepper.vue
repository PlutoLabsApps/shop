<script setup lang="ts">
const props = withDefaults(defineProps<{
  modelValue: number
  label: string
  id?: string
  min?: number
  max?: number
  disabled?: boolean
}>(), { min: 1, max: 10, disabled: false })
const emit = defineEmits<{ 'update:modelValue': [quantity: number] }>()
const { t } = useLocale()
const inputId = props.id || `quantity-${useId()}`
const draft = ref(String(props.modelValue))

watch(() => props.modelValue, (value) => {
  draft.value = String(value)
})

function commit(): void {
  const quantity = Number(draft.value)
  emit('update:modelValue', quantity)
  draft.value = String(props.modelValue)
}
</script>

<template>
  <div class="quantity-stepper">
    <label :for="inputId">{{ label }}</label>
    <div class="quantity-controls">
      <button
        type="button"
        :aria-label="t('decreaseQuantity')"
        :disabled="disabled || modelValue <= min"
        @click="emit('update:modelValue', modelValue - 1)"
      >
        −
      </button>
      <input
        :id="inputId"
        v-model="draft"
        name="quantity"
        type="number"
        inputmode="numeric"
        :min="min"
        :max="max"
        step="1"
        :disabled="disabled"
        @change="commit"
      >
      <button
        type="button"
        :aria-label="t('increaseQuantity')"
        :disabled="disabled || modelValue >= max"
        @click="emit('update:modelValue', modelValue + 1)"
      >
        +
      </button>
    </div>
  </div>
</template>
