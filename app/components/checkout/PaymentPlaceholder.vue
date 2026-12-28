<script setup lang="ts">
import { customerMessages } from './customerCopy'

const { locale } = useLocale()
const copy = computed(() => customerMessages[locale.value])
</script>

<template>
  <section class="payment-placeholder" aria-labelledby="payment-placeholder-heading">
    <h3 id="payment-placeholder-heading">{{ copy.paymentHeading }}</h3>
    <p>{{ copy.paymentPlaceholder }}</p>
  </section>
</template>
