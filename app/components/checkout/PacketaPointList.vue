<script setup lang="ts">
import type { PacketaPoint, PacketaPointsResponse } from '../../../shared/types/api'
import { customerMessages } from './customerCopy'

const props = defineProps<{
  kind: 'box' | 'branch'
  countryCode: 'CZ' | 'SK'
  modelValue: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const { locale } = useLocale()
const copy = computed(() => customerMessages[locale.value])
const points = ref<PacketaPoint[]>([])
const nextCursor = ref<string | null>(null)
const cache = ref<PacketaPointsResponse['cache'] | null>(null)
const pending = ref(false)
const error = ref(false)
const geolocationPending = ref(false)
const geolocationError = ref<'denied' | 'unavailable' | null>(null)
const coordinates = ref<{ lat: number, lng: number } | null>(null)
let generation = 0

async function load(reset = true): Promise<void> {
  const currentGeneration = ++generation
  if (reset) {
    points.value = []
    nextCursor.value = null
    cache.value = null
  }
  pending.value = true
  error.value = false
  try {
    const response = await $fetch<PacketaPointsResponse>('/api/delivery/packeta/points', {
      query: {
        kind: props.kind,
        countryCode: props.countryCode,
        locale: locale.value,
        limit: 50,
        ...(!reset && nextCursor.value ? { cursor: nextCursor.value } : {}),
        ...(coordinates.value ? coordinates.value : {}),
      },
    })
    if (currentGeneration !== generation) return
    const merged = reset ? response.items : [...points.value, ...response.items]
    points.value = Array.from(new Map(merged.map((point) => [point.id, point])).values())
    nextCursor.value = response.nextCursor
    cache.value = response.cache
  } catch {
    if (currentGeneration === generation) error.value = true
  } finally {
    if (currentGeneration === generation) pending.value = false
  }
}

function nearest(): void {
  geolocationError.value = null
  if (!navigator.geolocation) {
    geolocationError.value = 'unavailable'
    return
  }
  geolocationPending.value = true
  navigator.geolocation.getCurrentPosition((position) => {
    coordinates.value = { lat: position.coords.latitude, lng: position.coords.longitude }
    geolocationPending.value = false
    void load()
  }, () => {
    geolocationPending.value = false
    geolocationError.value = 'denied'
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 })
}

function pointDomId(point: PacketaPoint): string {
  return `packeta-point-${point.id.replace(/[^A-Za-z0-9_-]/g, '-')}`
}

function plainText(value: string): string {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

function openingEntries(point: PacketaPoint): Array<[string, string]> {
  return Object.entries(point.openingHours).map(([day, hours]) => [day, plainText(hours)])
}

function formattedSyncDate(): string {
  if (!cache.value) return ''
  return new Intl.DateTimeFormat(locale.value === 'cs' ? 'cs-CZ' : 'en-CZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Prague',
  }).format(new Date(cache.value.syncedAt))
}

function distance(point: PacketaPoint): string | null {
  if (point.distanceMeters === undefined) return null
  return new Intl.NumberFormat(locale.value === 'cs' ? 'cs-CZ' : 'en-CZ', { maximumFractionDigits: 1 })
    .format(point.distanceMeters / 1000) + ' km'
}

onMounted(() => void load())
watch(() => [props.kind, props.countryCode, locale.value] as const, () => {
  coordinates.value = null
  geolocationError.value = null
  void load()
})
</script>

<template>
  <section class="packeta-points" :aria-label="copy.selectPoint">
    <div class="point-list-actions">
      <button type="button" class="secondary-button" :disabled="geolocationPending" @click="nearest">
        {{ geolocationPending ? copy.nearestWorking : copy.nearest }}
      </button>
    </div>
    <p v-if="geolocationError" class="status-warning" role="status">
      {{ geolocationError === 'denied' ? copy.geolocationDenied : copy.geolocationUnavailable }}
    </p>
    <p v-if="cache?.stale" class="status-warning">{{ copy.feedStale }}</p>
    <p v-if="cache" class="field-hint">{{ copy.feedSynced }}: {{ formattedSyncDate() }}</p>

    <div v-if="pending && !points.length" class="points-progress">
      <progress :aria-label="copy.pointsLoading" />
      <p>{{ copy.pointsLoading }}</p>
    </div>
    <div v-else-if="error && !points.length" class="status-danger" role="alert">
      <p>{{ copy.pointsError }}</p>
      <button type="button" class="secondary-button" @click="load()">{{ copy.retry }}</button>
    </div>
    <p v-else-if="!points.length" class="status-warning">{{ copy.noPoints }}</p>

    <p v-if="modelValue && !points.some((point) => point.id === modelValue)" class="status-warning">
      {{ copy.selectedPointMissing }} {{ copy.selectedPoint }}: {{ modelValue }}
    </p>

    <div v-if="points.length" class="point-list">
      <label v-for="point in points" :key="point.id" class="point-card" :for="pointDomId(point)">
        <input
          :id="pointDomId(point)"
          type="radio"
          name="packeta-point"
          :value="point.id"
          :checked="modelValue === point.id"
          @change="emit('update:modelValue', point.id)"
        >
        <span class="point-card-content">
          <span class="point-card-heading">
            <strong>{{ point.name }}</strong>
            <span v-if="distance(point)" class="point-distance">{{ distance(point) }}</span>
          </span>
          <span class="point-address">{{ point.street }}, {{ point.city }}, {{ point.postalCode }}</span>
          <span class="point-accessibility">
            {{ copy.wheelchair }}: {{ point.wheelchairAccessible === null ? copy.wheelchairUnknown : point.wheelchairAccessible ? copy.wheelchairYes : copy.wheelchairNo }}
          </span>
          <span v-if="openingEntries(point).length" class="point-hours">
            <strong>{{ copy.openingHours }}</strong>
            <dl>
              <template v-for="[day, hours] in openingEntries(point)" :key="day">
                <div><dt>{{ day }}</dt><dd>{{ hours }}</dd></div>
              </template>
            </dl>
          </span>
        </span>
      </label>
    </div>

    <p v-if="error && points.length" class="status-danger" role="alert">{{ copy.pointsError }}</p>
    <button v-if="nextCursor" type="button" class="secondary-button" :disabled="pending" @click="load(false)">
      {{ pending ? copy.pointsLoading : copy.loadMore }}
    </button>
  </section>
</template>
