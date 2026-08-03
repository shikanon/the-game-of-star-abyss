import type { DomainEvent, LayerId } from './types'

export const LOCAL_CAMPAIGN_ID = 'local-campaign'

type DomainEventDraft = {
  layer: LayerId
  title: string
  detail: string
  tick?: number
  epochYear?: number
  time?: string
}

export function appendDomainEvent(events: DomainEvent[], draft: DomainEventDraft, campaignId = events[0]?.campaignId ?? LOCAL_CAMPAIGN_ID) {
  const sequence = events.length ? events[events.length - 1].sequence + 1 : 1
  const event = sealEvent(draft, sequence, campaignId)
  return [...events, event]
}

export function migrateDomainEvents(savedEvents: DomainEvent[] | undefined, campaignId = savedEvents?.[0]?.campaignId ?? LOCAL_CAMPAIGN_ID) {
  if (!Array.isArray(savedEvents)) return []
  return savedEvents.map((saved, index) => {
    const sequence = index + 1
    if (saved?.schemaVersion === 1 && saved.eventId && saved.sequence === sequence && Number.isInteger(saved.epochYear) && saved.epochYear >= 0) return saved
    return sealEvent({
      layer: saved.layer,
      title: saved.title,
      detail: saved.detail,
      time: saved.time,
      tick: Number.isInteger(saved.tick) ? saved.tick : 0,
      epochYear: Number.isInteger(saved.epochYear) ? saved.epochYear : Math.floor((Number.isInteger(saved.tick) ? saved.tick : 0) / 60),
    }, sequence, saved.campaignId || campaignId)
  })
}

export function eventManifestHash(events: DomainEvent[]) {
  return compactHash(JSON.stringify(events.map((event) => ({
    eventId: event.eventId,
    sequence: event.sequence,
    layer: event.layer,
    title: event.title,
    detail: event.detail,
    epochYear: event.epochYear,
    tick: event.tick,
  }))))
}

function sealEvent(draft: DomainEventDraft, sequence: number, campaignId: string): DomainEvent {
  const tick = Number.isInteger(draft.tick) && (draft.tick ?? 0) >= 0 ? draft.tick! : 0
  const epochYear = Number.isInteger(draft.epochYear) && (draft.epochYear ?? 0) >= 0 ? draft.epochYear! : Math.floor(tick / 60)
  const identity = compactHash(JSON.stringify({ campaignId, sequence, layer: draft.layer, title: draft.title, detail: draft.detail, epochYear, tick }))
  return {
    schemaVersion: 1,
    eventId: `event-${sequence}-${identity}`,
    campaignId,
    sequence,
    layer: draft.layer,
    title: draft.title,
    detail: draft.detail,
    epochYear,
    time: draft.time ?? formatEpochYear(epochYear),
    tick,
  }
}

export function formatEpochYear(year: number) {
  return `纪元${Math.max(0, Math.floor(year)).toString().padStart(4, '0')}年`
}

function compactHash(input: string) {
  let hash = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}
