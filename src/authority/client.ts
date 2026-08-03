import type { ChronicleFact } from '../brain/protocol'
import type { ClusterCampaignState, ClusterCommand, ClusterResources } from '../game/types'

export type CaretakerLease = {
  sessionId: string
  status: 'active' | 'awaiting_handoff' | 'released'
  startedAtMs: number
  expiresAtMs: number
  directiveSource: 'model-gateway' | 'local-fallback'
  directiveSummary: string
}

export type CaretakerIncident = {
  tick: number
  code: 'command_executed' | 'plan_exhausted' | 'red_line_reached' | 'contract_expired'
  title: string
  detail: string
  commandId?: string
}

export type CaretakerSessionResponse = CaretakerLease & {
  tick: number
  state: ClusterCampaignState
  commandLog: Array<ClusterCommand | { commandId: string; type: 'research' | 'refit'; targetId: string; source: 'brain'; issuedAtTick: number }>
  incidents: CaretakerIncident[]
  receipt?: { receiptId: string; stateHash: string; issuedAtMs: number; signature: string }
}

export function toCaretakerLease(session: CaretakerSessionResponse): CaretakerLease {
  return {
    sessionId: session.sessionId,
    status: session.status,
    startedAtMs: session.startedAtMs,
    expiresAtMs: session.expiresAtMs,
    directiveSource: session.directiveSource,
    directiveSummary: session.directiveSummary,
  }
}

export async function createCaretakerSession(input: {
  campaignId: string
  leaseVersion: number
  brainId: string
  tick: number
  state: ClusterCampaignState
  durationHours: 1 | 4 | 8 | 12
}, signal?: AbortSignal) {
  const reserve = reserveFrom(input.state.resources)
  const response = await authorityFetch('/api/authority/caretaker-sessions', {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      campaignId: input.campaignId,
      leaseVersion: input.leaseVersion,
      brainId: input.brainId,
      tick: input.tick,
      state: input.state,
      contract: {
        layer: 4,
        requestedDurationSeconds: input.durationHours * 60 * 60,
        allowedActions: ['explore', 'expand', 'develop', 'research', 'refit'],
        allowIrreversible: false,
        allowEradication: false,
        reserve,
        maxCommands: Math.min(512, input.durationHours * 36),
        forbiddenTargetIds: [],
      },
    }),
  }) as { session: CaretakerSessionResponse }
  return response.session
}

export async function refreshCaretakerSession(sessionId: string, signal?: AbortSignal) {
  return authorityFetch(`/api/authority/caretaker-sessions/${encodeURIComponent(sessionId)}`, { signal }) as Promise<CaretakerSessionResponse>
}

export async function handoffCaretakerSession(sessionId: string, signal?: AbortSignal) {
  return authorityFetch(`/api/authority/caretaker-sessions/${encodeURIComponent(sessionId)}/handoff`, { method: 'POST', signal }) as Promise<CaretakerSessionResponse>
}

export async function sealCampaignArchive(input: {
  campaignId: string
  speciesName: string
  finalStateHash: string
  eventManifestHash: string
  facts: ChronicleFact[]
}, signal?: AbortSignal) {
  return authorityFetch('/api/authority/archives', {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  }) as Promise<{
    archiveId: string
    sealedAtMs: number
    receipt: { receiptId: string; stateHash: string; issuedAtMs: number; signature: string }
  }>
}

function reserveFrom(resources: ClusterResources): ClusterResources {
  return {
    energy: Math.max(20, Math.floor(resources.energy * .18)),
    materials: Math.max(20, Math.floor(resources.materials * .18)),
    knowledge: Math.max(20, Math.floor(resources.knowledge * .18)),
    influence: Math.max(20, Math.floor(resources.influence * .18)),
  }
}

async function authorityFetch(path: string, init?: RequestInit) {
  if (import.meta.env.VITE_AUTHORITY_API_ENABLED === 'false') throw new Error('authority_api_disabled')
  const response = await fetch(path, init)
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { code?: string }
    throw new Error(payload.code ?? `authority_http_${response.status}`)
  }
  return response.json()
}
