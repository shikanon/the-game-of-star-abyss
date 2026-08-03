import { randomBytes } from 'node:crypto'
import pg from 'pg'
import type { Pool as PgPool } from 'pg'
import type { CharacterAsset } from '../src/game/types'

const { Pool } = pg

export type CharacterGenerationStatus = 'generating' | 'ready' | 'failed'

export type CharacterGenerationRecord = {
  generationId: string
  userId: string
  campaignId?: string
  blueprintId: string
  blueprintChecksum: string
  promptVersion: string
  promptHash: string
  promptText: string
  provider: 'ark-seedream' | 'image-gateway'
  status: CharacterGenerationStatus
  asset?: CharacterAsset
  errorCode?: string
  createdAt: string
  updatedAt: string
}

export interface CharacterAssetStore {
  readonly kind: 'memory-prototype' | 'postgresql'
  initialize(): Promise<void>
  findReady(userId: string, blueprintId: string, promptVersion: string): Promise<CharacterGenerationRecord | null>
  create(input: Omit<CharacterGenerationRecord, 'generationId' | 'status' | 'asset' | 'errorCode' | 'createdAt' | 'updatedAt'>): Promise<CharacterGenerationRecord>
  complete(generationId: string, asset: CharacterAsset): Promise<CharacterGenerationRecord>
  fail(generationId: string, errorCode: string): Promise<void>
  close(): Promise<void>
}

export function createCharacterAssetStore(database?: { url: string; ssl: boolean; rejectUnauthorized: boolean }): CharacterAssetStore {
  return database ? new PostgresCharacterAssetStore(database) : new MemoryCharacterAssetStore()
}

class MemoryCharacterAssetStore implements CharacterAssetStore {
  readonly kind = 'memory-prototype' as const
  private readonly records = new Map<string, CharacterGenerationRecord>()

  async initialize() {}

  async findReady(userId: string, blueprintId: string, promptVersion: string) {
    return [...this.records.values()]
      .filter((record) => record.userId === userId && record.blueprintId === blueprintId && record.promptVersion === promptVersion && record.status === 'ready' && record.asset)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0] ?? null
  }

  async create(input: Omit<CharacterGenerationRecord, 'generationId' | 'status' | 'asset' | 'errorCode' | 'createdAt' | 'updatedAt'>) {
    const now = new Date().toISOString()
    const record: CharacterGenerationRecord = {
      ...input,
      generationId: `char-${randomBytes(12).toString('base64url')}`,
      status: 'generating',
      createdAt: now,
      updatedAt: now,
    }
    this.records.set(record.generationId, structuredClone(record))
    return record
  }

  async complete(generationId: string, asset: CharacterAsset) {
    const current = this.records.get(generationId)
    if (!current) throw new Error('character_generation_not_found')
    const record = { ...current, status: 'ready' as const, asset: structuredClone(asset), errorCode: undefined, updatedAt: new Date().toISOString() }
    this.records.set(generationId, record)
    return structuredClone(record)
  }

  async fail(generationId: string, errorCode: string) {
    const current = this.records.get(generationId)
    if (!current) return
    this.records.set(generationId, { ...current, status: 'failed', errorCode: errorCode.slice(0, 120), updatedAt: new Date().toISOString() })
  }

  async close() {}
}

class PostgresCharacterAssetStore implements CharacterAssetStore {
  readonly kind = 'postgresql' as const
  private readonly pool: PgPool

  constructor(database: { url: string; ssl: boolean; rejectUnauthorized: boolean }) {
    this.pool = new Pool({ connectionString: database.url, ssl: database.ssl ? { rejectUnauthorized: database.rejectUnauthorized } : undefined, max: 4 })
  }

  async initialize() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS star_abyss_character_generations (
        generation_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES star_abyss_users(user_id) ON DELETE CASCADE,
        campaign_id TEXT,
        blueprint_id TEXT NOT NULL,
        blueprint_checksum TEXT NOT NULL,
        prompt_version TEXT NOT NULL,
        prompt_hash TEXT NOT NULL,
        prompt_text TEXT NOT NULL,
        provider TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('generating', 'ready', 'failed')),
        asset JSONB,
        error_code TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS star_abyss_character_generations_lookup_idx
        ON star_abyss_character_generations (user_id, blueprint_id, prompt_version, updated_at DESC);
    `)
  }

  async findReady(userId: string, blueprintId: string, promptVersion: string) {
    const result = await this.pool.query<GenerationRow>(
      `SELECT * FROM star_abyss_character_generations
       WHERE user_id = $1 AND blueprint_id = $2 AND prompt_version = $3 AND status = 'ready' AND asset IS NOT NULL
       ORDER BY updated_at DESC LIMIT 1`,
      [userId, blueprintId, promptVersion],
    )
    return result.rows[0] ? fromRow(result.rows[0]) : null
  }

  async create(input: Omit<CharacterGenerationRecord, 'generationId' | 'status' | 'asset' | 'errorCode' | 'createdAt' | 'updatedAt'>) {
    const generationId = `char-${randomBytes(12).toString('base64url')}`
    const result = await this.pool.query<GenerationRow>(
      `INSERT INTO star_abyss_character_generations (
        generation_id, user_id, campaign_id, blueprint_id, blueprint_checksum, prompt_version, prompt_hash, prompt_text, provider, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'generating') RETURNING *`,
      [generationId, input.userId, input.campaignId ?? null, input.blueprintId, input.blueprintChecksum, input.promptVersion, input.promptHash, input.promptText, input.provider],
    )
    return fromRow(result.rows[0]!)
  }

  async complete(generationId: string, asset: CharacterAsset) {
    const result = await this.pool.query<GenerationRow>(
      `UPDATE star_abyss_character_generations
       SET status = 'ready', asset = $2::jsonb, error_code = NULL, updated_at = now()
       WHERE generation_id = $1 RETURNING *`,
      [generationId, JSON.stringify(asset)],
    )
    if (!result.rows[0]) throw new Error('character_generation_not_found')
    return fromRow(result.rows[0])
  }

  async fail(generationId: string, errorCode: string) {
    await this.pool.query(
      `UPDATE star_abyss_character_generations
       SET status = 'failed', error_code = $2, updated_at = now() WHERE generation_id = $1`,
      [generationId, errorCode.slice(0, 120)],
    )
  }

  async close() { await this.pool.end() }
}

type GenerationRow = {
  generation_id: string
  user_id: string
  campaign_id: string | null
  blueprint_id: string
  blueprint_checksum: string
  prompt_version: string
  prompt_hash: string
  prompt_text: string
  provider: CharacterGenerationRecord['provider']
  status: CharacterGenerationStatus
  asset: CharacterAsset | null
  error_code: string | null
  created_at: Date
  updated_at: Date
}

function fromRow(row: GenerationRow): CharacterGenerationRecord {
  return {
    generationId: row.generation_id,
    userId: row.user_id,
    campaignId: row.campaign_id ?? undefined,
    blueprintId: row.blueprint_id,
    blueprintChecksum: row.blueprint_checksum,
    promptVersion: row.prompt_version,
    promptHash: row.prompt_hash,
    promptText: row.prompt_text,
    provider: row.provider,
    status: row.status,
    asset: row.asset ?? undefined,
    errorCode: row.error_code ?? undefined,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}
