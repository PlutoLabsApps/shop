<script setup lang="ts">
import type { AdminOrderDetail } from '../../../shared/types/api'

defineProps<{ events: AdminOrderDetail['audit'] }>()
function date(value: string): string {
  return new Intl.DateTimeFormat('en-CZ', { dateStyle: 'medium', timeStyle: 'long', timeZone: 'Europe/Prague' }).format(new Date(value))
}
</script>

<template>
  <ol class="audit-list">
    <li v-for="event in events" :key="event.id">
      <div class="audit-heading">
        <strong>{{ event.eventType.replaceAll('_', ' ') }}</strong>
        <time :datetime="event.createdAt">{{ date(event.createdAt) }}</time>
      </div>
      <p>{{ event.actorType }}<span v-if="event.actorId">: {{ event.actorId }}</span></p>
      <dl v-if="Object.keys(event.data).length" class="audit-data">
        <template v-for="(value, key) in event.data" :key="key">
          <dt>{{ key }}</dt>
          <dd>{{ value }}</dd>
        </template>
      </dl>
    </li>
  </ol>
</template>

<style scoped>
.audit-list{display:grid;gap:1rem;margin:0;padding:0;list-style:none}
.audit-list li{padding:1rem;border-left:3px solid var(--line);background:var(--soft)}
.audit-heading{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap}
.audit-heading strong{text-transform:capitalize}
.audit-heading time,.audit-list p{color:var(--muted);font-size:.875rem}
.audit-list p{margin:.35rem 0}
.audit-data{display:grid;grid-template-columns:minmax(8rem,auto) minmax(0,1fr);gap:.25rem 1rem;margin:.75rem 0 0;font-size:.75rem}
.audit-data dt{color:var(--muted)}
.audit-data dd{margin:0;overflow-wrap:anywhere}
@media(max-width:480px){.audit-data{grid-template-columns:1fr}.audit-data dd{margin-bottom:.5rem}}
</style>
