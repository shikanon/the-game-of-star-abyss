import assert from 'node:assert/strict'
import { AccountStoreError, createAccountStore } from '../server/accountStore'

const store = createAccountStore()
await store.initialize()

const created = await store.register({ email: 'Pilot@Example.com', password: 'long-test-password', nickname: '暴掠的秦王', bgmVolume: .42 })
assert.equal(created.email, 'pilot@example.com')
assert.equal(created.nickname, '暴掠的秦王')
assert.equal(created.bgmVolume, .42)

const restored = await store.verify('pilot@example.com', 'long-test-password')
assert.equal(restored.userId, created.userId)
await assert.rejects(() => store.verify('pilot@example.com', 'incorrect-password'), (error: unknown) => error instanceof AccountStoreError && error.code === 'invalid_credentials')
await assert.rejects(() => store.register({ email: 'pilot@example.com', password: 'another-test-password', nickname: '重复者', bgmVolume: .5 }), (error: unknown) => error instanceof AccountStoreError && error.code === 'email_taken')

const updated = await store.update(created.userId, { nickname: '沉默的观测者', bgmVolume: .78 })
assert.equal(updated.nickname, '沉默的观测者')
assert.equal(updated.bgmVolume, .78)
assert.equal((await store.findById(created.userId))?.nickname, '沉默的观测者')

await store.close()
process.stdout.write(`account store verified: ${created.userId}\n`)
