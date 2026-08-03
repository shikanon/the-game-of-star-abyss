import { getCivilizationBundleForNode } from '../game/galaxyData'
import { advanceGalaxyEconomy, applyGalaxyCommand, applyGalaxyOpponentDirective } from '../game/galaxyEngine'
import type { GalaxyCampaignState, GalaxyCommandType, GalaxyIdeal, GalaxyOpponentPosture } from '../game/types'

type Incoming =
  | { type: 'init'; galaxy: GalaxyCampaignState; tick: number }
  | { type: 'command'; command: GalaxyCommandType; targetId?: string; ideal?: GalaxyIdeal; battlegroupId?: string }
  | { type: 'opponent-directive'; targetId: string; posture: GalaxyOpponentPosture; publicMessage: string }

let galaxy: GalaxyCampaignState
let tick = 0

function snapshot(reason: 'tick' | 'init' | 'command' | 'economy') {
  postMessage({ type: 'snapshot', reason, tick, ...(reason === 'tick' ? {} : { galaxy }) })
}

function advance() {
  if (!galaxy) return
  tick += 1
  const next = advanceGalaxyEconomy(galaxy, tick)
  if (next !== galaxy) {
    const before = galaxy.resources
    galaxy = next
    postMessage({
      type: 'event', kind: 'economy', tick, title: '星系网络结算',
      text: `后台协议网络完成周期结算：洞察 ${signed(galaxy.resources.insight - before.insight)}，授权 ${signed(galaxy.resources.mandate - before.mandate)}，战力 ${signed(galaxy.resources.force - before.force)}；星系压力 ${galaxy.pressure}。`,
      stateHash: galaxy.stateHash,
    })
    snapshot('economy')
    return
  }
  snapshot('tick')
}

self.onmessage = ({ data }: MessageEvent<Incoming>) => {
  if (data.type === 'init') {
    galaxy = data.galaxy
    tick = data.tick
    snapshot('init')
    return
  }
  if (data.type === 'opponent-directive') {
    const result = applyGalaxyOpponentDirective(galaxy, data.targetId, data.posture, data.publicMessage, tick)
    if (result.accepted) galaxy = result.state
    postMessage({
      type: 'event', kind: result.accepted ? 'opponent' : 'opponent-rejected', tick,
      title: result.title, text: result.text, commandId: result.commandId,
      rejectionCode: result.rejectionCode, stateHash: galaxy.stateHash,
    })
    if (result.accepted) snapshot('command')
    return
  }
  const result = applyGalaxyCommand(galaxy, {
    type: data.command,
    targetId: data.targetId,
    ideal: data.ideal,
    battlegroupId: data.battlegroupId,
    source: 'player',
    issuedAtTick: tick,
  })
  if (result.accepted) galaxy = result.state
  postMessage({
    type: 'event',
    kind: result.accepted ? 'command' : 'command-rejected',
    tick,
    title: result.title,
    text: result.text,
    opponentText: result.opponentText,
    commandId: result.commandId,
    rejectionCode: result.rejectionCode,
    stateHash: galaxy.stateHash,
  })
  if (result.accepted) {
    snapshot('command')
    if (data.command !== 'commit' && data.targetId && getCivilizationBundleForNode(data.targetId)) {
      postMessage({ type: 'opponent-request', tick, targetId: data.targetId, triggeringAction: data.command, galaxy })
    }
  }
}

setInterval(advance, 100)

function signed(value: number) {
  return `${value >= 0 ? '+' : ''}${value}`
}
