import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import pg from 'pg'
import type { Pool as PgPool } from 'pg'

const { Pool } = pg

export type StoredAccount = {
  userId: string
  email: string
  nickname: string
  bgmVolume: number
  passwordHash: string
}

export type PublicAccount = Omit<StoredAccount, 'passwordHash'>

export class AccountStoreError extends Error {
  constructor(readonly code: 'email_taken' | 'invalid_credentials' | 'unauthorized') {
    super(code)
  }
}

export interface AccountStore {
  readonly kind: 'memory-prototype' | 'postgresql'
  initialize(): Promise<void>
  register(input: { email: string; password: string; nickname: string; bgmVolume: number }): Promise<PublicAccount>
  verify(email: string, password: string): Promise<PublicAccount>
  findById(userId: string): Promise<PublicAccount | null>
  update(userId: string, input: { nickname: string; bgmVolume: number }): Promise<PublicAccount>
  close(): Promise<void>
}

export function createAccountStore(database?: { url: string; ssl: boolean; rejectUnauthorized: boolean }): AccountStore {
  return database ? new PostgresAccountStore(database) : new MemoryAccountStore()
}

class MemoryAccountStore implements AccountStore {
  readonly kind = 'memory-prototype' as const
  private readonly byId = new Map<string, StoredAccount>()
  private readonly idByEmail = new Map<string, string>()

  async initialize() {}

  async register(input: { email: string; password: string; nickname: string; bgmVolume: number }) {
    const email = normalizeEmail(input.email)
    if (this.idByEmail.has(email)) throw new AccountStoreError('email_taken')
    const account: StoredAccount = { userId: newUserId(), email, nickname: normalizeNickname(input.nickname), bgmVolume: normalizeVolume(input.bgmVolume), passwordHash: hashPassword(input.password) }
    this.byId.set(account.userId, account)
    this.idByEmail.set(email, account.userId)
    return toPublic(account)
  }

  async verify(emailInput: string, password: string) {
    const userId = this.idByEmail.get(normalizeEmail(emailInput))
    const account = userId ? this.byId.get(userId) : undefined
    if (!account || !verifyPassword(password, account.passwordHash)) throw new AccountStoreError('invalid_credentials')
    return toPublic(account)
  }

  async findById(userId: string) {
    const account = this.byId.get(userId)
    return account ? toPublic(account) : null
  }

  async update(userId: string, input: { nickname: string; bgmVolume: number }) {
    const account = this.byId.get(userId)
    if (!account) throw new AccountStoreError('unauthorized')
    const next = { ...account, nickname: normalizeNickname(input.nickname), bgmVolume: normalizeVolume(input.bgmVolume) }
    this.byId.set(userId, next)
    return toPublic(next)
  }

  async close() {}
}

class PostgresAccountStore implements AccountStore {
  readonly kind = 'postgresql' as const
  private readonly pool: PgPool

  constructor(database: { url: string; ssl: boolean; rejectUnauthorized: boolean }) {
    this.pool = new Pool({ connectionString: database.url, ssl: database.ssl ? { rejectUnauthorized: database.rejectUnauthorized } : undefined, max: 4 })
  }

  async initialize() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS star_abyss_users (
        user_id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        nickname TEXT NOT NULL,
        bgm_volume REAL NOT NULL DEFAULT 0.6 CHECK (bgm_volume >= 0 AND bgm_volume <= 1),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS star_abyss_users_email_idx ON star_abyss_users (email);
    `)
  }

  async register(input: { email: string; password: string; nickname: string; bgmVolume: number }) {
    const account: StoredAccount = {
      userId: newUserId(), email: normalizeEmail(input.email), nickname: normalizeNickname(input.nickname), bgmVolume: normalizeVolume(input.bgmVolume), passwordHash: hashPassword(input.password),
    }
    try {
      await this.pool.query(
        `INSERT INTO star_abyss_users (user_id, email, password_hash, nickname, bgm_volume) VALUES ($1, $2, $3, $4, $5)`,
        [account.userId, account.email, account.passwordHash, account.nickname, account.bgmVolume],
      )
    } catch (error: unknown) {
      if (isUniqueViolation(error)) throw new AccountStoreError('email_taken')
      throw error
    }
    return toPublic(account)
  }

  async verify(emailInput: string, password: string) {
    const result = await this.pool.query<StoredAccount>(
      `SELECT user_id AS "userId", email, password_hash AS "passwordHash", nickname, bgm_volume AS "bgmVolume" FROM star_abyss_users WHERE email = $1`,
      [normalizeEmail(emailInput)],
    )
    const account = result.rows[0]
    if (!account || !verifyPassword(password, account.passwordHash)) throw new AccountStoreError('invalid_credentials')
    return toPublic(account)
  }

  async findById(userId: string) {
    const result = await this.pool.query<StoredAccount>(
      `SELECT user_id AS "userId", email, password_hash AS "passwordHash", nickname, bgm_volume AS "bgmVolume" FROM star_abyss_users WHERE user_id = $1`, [userId],
    )
    return result.rows[0] ? toPublic(result.rows[0]) : null
  }

  async update(userId: string, input: { nickname: string; bgmVolume: number }) {
    const result = await this.pool.query<StoredAccount>(
      `UPDATE star_abyss_users SET nickname = $2, bgm_volume = $3, updated_at = now()
       WHERE user_id = $1
       RETURNING user_id AS "userId", email, password_hash AS "passwordHash", nickname, bgm_volume AS "bgmVolume"`,
      [userId, normalizeNickname(input.nickname), normalizeVolume(input.bgmVolume)],
    )
    if (!result.rows[0]) throw new AccountStoreError('unauthorized')
    return toPublic(result.rows[0])
  }

  async close() { await this.pool.end() }
}

function hashPassword(password: string) {
  const salt = randomBytes(16)
  const derived = scryptSync(password, salt, 64)
  return `scrypt$${salt.toString('base64url')}$${derived.toString('base64url')}`
}

function verifyPassword(password: string, encoded: string) {
  const [kind, saltEncoded, hashEncoded] = encoded.split('$')
  if (kind !== 'scrypt' || !saltEncoded || !hashEncoded) return false
  const expected = Buffer.from(hashEncoded, 'base64url')
  const actual = scryptSync(password, Buffer.from(saltEncoded, 'base64url'), expected.length)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function normalizeEmail(value: string) { return value.trim().toLowerCase() }
function normalizeNickname(value: string) { return value.trim().slice(0, 18) || '无名观测者' }
function normalizeVolume(value: number) { return Math.min(1, Math.max(0, Number.isFinite(value) ? value : .6)) }
function newUserId() { return `usr_${randomBytes(12).toString('base64url')}` }
function toPublic(account: StoredAccount): PublicAccount { const { passwordHash: _passwordHash, ...publicAccount } = account; return publicAccount }
function isUniqueViolation(error: unknown): error is { code?: string } { return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505' }
