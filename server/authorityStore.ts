import pg from 'pg'
import type { Pool as PgPool } from 'pg'
import type { AuthoritySnapshot } from './authority'

const { Pool } = pg

export type AssetRecord = {
  assetId: string
  kind: 'character-portrait' | 'character-sheet' | 'motion-frame' | 'environment' | 'ui-concept' | 'spine-handoff'
  objectKey: string
  publicUrl: string
  contentType: string
  byteSize: number
  source: 'ark-seedream' | 'image-gateway' | 'authored' | 'derived'
  createdAt: string
  tags: string[]
  blueprintId?: string
  parentAssetId?: string
  metadata: Record<string, string | number | boolean>
}

export interface AuthorityStateStore {
  readonly kind: 'memory-prototype' | 'postgresql'
  initialize(): Promise<void>
  transact<T>(operation: (snapshot: AuthoritySnapshot) => { value: T; snapshot: AuthoritySnapshot }): Promise<T>
  recordAsset(record: AssetRecord): Promise<void>
  listAssets(limit: number): Promise<AssetRecord[]>
  close(): Promise<void>
}

export function createAuthorityStateStore(database?: { url: string; ssl: boolean; rejectUnauthorized: boolean }): AuthorityStateStore {
  return database ? new PostgresAuthorityStateStore(database) : new MemoryAuthorityStateStore()
}

class MemoryAuthorityStateStore implements AuthorityStateStore {
  readonly kind = 'memory-prototype' as const
  private state: AuthoritySnapshot = emptyAuthoritySnapshot()
  private readonly assets = new Map<string, AssetRecord>()

  async initialize() {}

  async transact<T>(operation: (snapshot: AuthoritySnapshot) => { value: T; snapshot: AuthoritySnapshot }) {
    const result = operation(structuredClone(this.state))
    this.state = structuredClone(result.snapshot)
    return result.value
  }

  async recordAsset(record: AssetRecord) { this.assets.set(record.assetId, structuredClone(record)) }

  async listAssets(limit: number) {
    return [...this.assets.values()]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, limit)
      .map((record) => structuredClone(record))
  }

  async close() {}
}

class PostgresAuthorityStateStore implements AuthorityStateStore {
  readonly kind = 'postgresql' as const
  private readonly pool: PgPool

  constructor(database: { url: string; ssl: boolean; rejectUnauthorized: boolean }) {
    this.pool = new Pool({
      connectionString: database.url,
      ssl: database.ssl ? { rejectUnauthorized: database.rejectUnauthorized } : undefined,
      max: 8,
    })
  }

  async initialize() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS star_abyss_authority_state (
        state_key TEXT PRIMARY KEY,
        revision BIGINT NOT NULL DEFAULT 0,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS star_abyss_asset_catalog (
        asset_id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        object_key TEXT NOT NULL UNIQUE,
        public_url TEXT NOT NULL,
        content_type TEXT NOT NULL,
        byte_size INTEGER NOT NULL,
        source TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL,
        tags JSONB NOT NULL,
        blueprint_id TEXT,
        parent_asset_id TEXT,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE INDEX IF NOT EXISTS star_abyss_asset_catalog_created_at_idx ON star_abyss_asset_catalog (created_at DESC);
    `)
    await this.pool.query(
      `INSERT INTO star_abyss_authority_state (state_key, payload)
       VALUES ('global', $1::jsonb) ON CONFLICT (state_key) DO NOTHING`,
      [JSON.stringify(emptyAuthoritySnapshot())],
    )
  }

  async transact<T>(operation: (snapshot: AuthoritySnapshot) => { value: T; snapshot: AuthoritySnapshot }) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const result = await client.query<{ payload: AuthoritySnapshot; revision: string }>(
        `SELECT payload, revision FROM star_abyss_authority_state WHERE state_key = 'global' FOR UPDATE`,
      )
      const current = result.rows[0]?.payload ?? emptyAuthoritySnapshot()
      const next = operation(structuredClone(current))
      await client.query(
        `UPDATE star_abyss_authority_state
         SET payload = $1::jsonb, revision = revision + 1, updated_at = now()
         WHERE state_key = 'global'`,
        [JSON.stringify(next.snapshot)],
      )
      await client.query('COMMIT')
      return next.value
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined)
      throw error
    } finally {
      client.release()
    }
  }

  async recordAsset(record: AssetRecord) {
    await this.pool.query(
      `INSERT INTO star_abyss_asset_catalog (
        asset_id, kind, object_key, public_url, content_type, byte_size, source,
        created_at, tags, blueprint_id, parent_asset_id, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $9::jsonb, $10, $11, $12::jsonb)
      ON CONFLICT (asset_id) DO UPDATE SET
        public_url = EXCLUDED.public_url, content_type = EXCLUDED.content_type,
        byte_size = EXCLUDED.byte_size, tags = EXCLUDED.tags, metadata = EXCLUDED.metadata`,
      [record.assetId, record.kind, record.objectKey, record.publicUrl, record.contentType, record.byteSize, record.source, record.createdAt, JSON.stringify(record.tags), record.blueprintId ?? null, record.parentAssetId ?? null, JSON.stringify(record.metadata)],
    )
  }

  async listAssets(limit: number) {
    const result = await this.pool.query<{
      asset_id: string; kind: AssetRecord['kind']; object_key: string; public_url: string; content_type: string; byte_size: number; source: AssetRecord['source']; created_at: Date; tags: string[]; blueprint_id: string | null; parent_asset_id: string | null; metadata: AssetRecord['metadata']
    }>(
      `SELECT asset_id, kind, object_key, public_url, content_type, byte_size, source, created_at, tags, blueprint_id, parent_asset_id, metadata
       FROM star_abyss_asset_catalog ORDER BY created_at DESC LIMIT $1`,
      [Math.min(Math.max(limit, 1), 200)],
    )
    return result.rows.map((row) => ({
      assetId: row.asset_id, kind: row.kind, objectKey: row.object_key, publicUrl: row.public_url,
      contentType: row.content_type, byteSize: row.byte_size, source: row.source,
      createdAt: row.created_at.toISOString(), tags: row.tags, blueprintId: row.blueprint_id ?? undefined,
      parentAssetId: row.parent_asset_id ?? undefined, metadata: row.metadata,
    }))
  }

  async close() { await this.pool.end() }
}

function emptyAuthoritySnapshot(): AuthoritySnapshot {
  return { schemaVersion: 1, caretakerSessions: [], caretakerLeases: [], archives: [], pvpBundles: [] }
}
