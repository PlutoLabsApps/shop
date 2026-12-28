<script setup lang="ts">
import type { AdminEmailDetail } from '../../composables/useAdminOrders'

const props = defineProps<{ email: AdminEmailDetail }>()
const previewDocument = computed(() => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"><style>body{font:16px/1.5 Arial,sans-serif;margin:16px;color:#171717}img{max-width:100%}a{color:#174b83}</style></head><body>${props.email.htmlBody}</body></html>`)
function date(value: string | null): string {
  return value ? new Intl.DateTimeFormat('en-CZ', { dateStyle: 'medium', timeStyle: 'long', timeZone: 'Europe/Prague' }).format(new Date(value)) : 'Not recorded'
}
</script>

<template>
  <div class="email-preview">
    <dl class="email-meta">
      <div><dt>Type</dt><dd>{{ email.type.replaceAll('_', ' ') }}</dd></div>
      <div><dt>Status</dt><dd>{{ email.status }}</dd></div>
      <div><dt>From</dt><dd>{{ email.fromEmail }}</dd></div>
      <div><dt>To</dt><dd>{{ email.toEmail }}</dd></div>
      <div><dt>Subject</dt><dd>{{ email.subject || 'Not rendered yet' }}</dd></div>
      <div><dt>Sent</dt><dd>{{ date(email.sentAt) }}</dd></div>
      <div><dt>Manual resend</dt><dd>{{ email.manualResend ? 'Yes' : 'No' }}</dd></div>
    </dl>
    <p v-if="email.safeError" class="email-error" role="alert">Safe delivery error: {{ email.safeError }}</p>
    <section aria-labelledby="plain-text-heading">
      <h2 id="plain-text-heading">Plain text</h2>
      <pre>{{ email.textBody || 'The email body has not been rendered yet.' }}</pre>
    </section>
    <section aria-labelledby="html-preview-heading">
      <h2 id="html-preview-heading">Sandboxed HTML preview</h2>
      <iframe
        class="email-frame"
        title="Sandboxed email HTML"
        sandbox=""
        referrerpolicy="no-referrer"
        :srcdoc="previewDocument"
      />
    </section>
    <section aria-labelledby="attempts-heading">
      <h2 id="attempts-heading">Delivery attempts</h2>
      <p v-if="!email.attempts.length">No delivery attempts recorded.</p>
      <ol v-else class="attempts">
        <li v-for="attempt in email.attempts" :key="attempt.id">
          <strong>Attempt {{ attempt.attemptNumber }}: {{ attempt.status }}</strong>
          <span>Started {{ date(attempt.startedAt) }}</span>
          <span>Finished {{ date(attempt.finishedAt) }}</span>
          <span v-if="attempt.safeError">Safe error: {{ attempt.safeError }}</span>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.email-preview{display:grid;gap:1.5rem}
.email-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin:0}
.email-meta div{min-width:0}
.email-meta dt{color:var(--muted);font-size:.75rem}
.email-meta dd{margin:.25rem 0 0;overflow-wrap:anywhere}
h2{font-size:1.125rem;font-weight:400}
pre{max-width:100%;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;padding:1rem;border:1px solid var(--line);border-radius:var(--control-radius);background:var(--soft);font: .875rem/1.6 monospace}
.email-frame{display:block;width:100%;min-height:32rem;border:1px solid var(--line);border-radius:var(--control-radius);background:white}
.email-error{padding:1rem;border-left:3px solid var(--danger);background:var(--danger-surface);color:var(--danger)}
.attempts{display:grid;gap:.75rem;padding:0;list-style:none}
.attempts li{display:grid;gap:.25rem;padding:1rem;border:1px solid var(--line);border-radius:var(--control-radius)}
.attempts span{font-size:.875rem;color:var(--muted)}
@media(max-width:600px){.email-meta{grid-template-columns:1fr}.email-frame{min-height:24rem}}
</style>
