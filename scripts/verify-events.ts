import assert from 'node:assert/strict'
import { appendDomainEvent, eventManifestHash, migrateDomainEvents } from '../src/game/eventLog'
import type { DomainEvent } from '../src/game/types'

const draftOne = { layer: 1 as const, title: '构型锁定', detail: '蓝图已封存。', tick: 0, time: '00:01' }
const draftTwo = { layer: 2 as const, title: '第一季度议事结算', detail: '盟约成立。', tick: 0, time: '00:02' }

const firstRun = appendDomainEvent(appendDomainEvent([], draftOne), draftTwo)
const replay = appendDomainEvent(appendDomainEvent([], draftOne), draftTwo)
assert.deepEqual(firstRun.map((event) => event.eventId), replay.map((event) => event.eventId), 'same event transcript must reproduce stable ids')
assert.deepEqual(firstRun.map((event) => event.sequence), [1, 2])
assert.ok(firstRun.every((event) => event.schemaVersion === 1 && event.campaignId === 'local-campaign'))
assert.equal(eventManifestHash(firstRun), eventManifestHash(replay), 'same authoritative transcript must seal to the same manifest hash')

const changed = appendDomainEvent([], { ...draftOne, detail: '不同的权威事实。' })
assert.notEqual(changed[0].eventId, firstRun[0].eventId, 'event identity must include factual content')
assert.notEqual(eventManifestHash(changed), eventManifestHash(firstRun), 'changed facts must alter the sealed manifest')

const dated = appendDomainEvent([], { layer: 4, title: '文明历校准', detail: '前台游玩 72 秒对应十二个文明年。', tick: 720, epochYear: 12 })
assert.equal(dated[0].epochYear, 12)
assert.equal(dated[0].time, '纪元0012年')
assert.notEqual(eventManifestHash(dated), eventManifestHash(appendDomainEvent([], { layer: 4, title: '文明历校准', detail: '前台游玩 72 秒对应十二个文明年。', tick: 720, epochYear: 11 })), 'epoch years are sealed facts, not display-only timestamps')

const legacy = [{ layer: 1, title: '旧事件', detail: '来自早期存档。', time: '12:30' }] as DomainEvent[]
const migrated = migrateDomainEvents(legacy)
assert.equal(migrated[0].sequence, 1)
assert.equal(migrated[0].time, '12:30')
assert.equal(migrated[0].epochYear, 0)
assert.match(migrated[0].eventId, /^event-1-/)

process.stdout.write(`event log verified: ${firstRun.map((event) => event.eventId).join(', ')}\n`)
