import { createHash } from 'node:crypto'
import { createHmac } from 'node:crypto'
import sharp from 'sharp'
import type { RuntimeConfig } from './config'
import type { AssetRecord, AuthorityStateStore } from './authorityStore'

type AssetKind = AssetRecord['kind']

export class AssetLibrary {
  constructor(private readonly config: RuntimeConfig, private readonly store: AuthorityStateStore) {}

  get ready() { return Boolean(this.config.objectStorage) }

  async ingestRemoteImage(input: {
    originUrl: string
    kind: AssetKind
    source?: AssetRecord['source']
    blueprintId?: string
    tags: string[]
    parentAssetId?: string
    metadata?: AssetRecord['metadata']
  }) {
    if (!input.originUrl.startsWith('https://')) throw new Error('asset_origin_must_use_https')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.config.objectStorage?.readTimeoutMs ?? 120_000)
    try {
      const response = await fetch(input.originUrl, { signal: controller.signal, redirect: 'error' })
      if (!response.ok) throw new Error(`asset_origin_fetch_${response.status}`)
      const contentType = response.headers.get('content-type')?.split(';')[0] || 'image/png'
      if (!contentType.startsWith('image/')) throw new Error('asset_origin_not_image')
      const bytes = Buffer.from(await response.arrayBuffer())
      return this.storeBuffer({ ...input, bytes, contentType })
    } finally {
      clearTimeout(timeout)
    }
  }

  async storeBuffer(input: {
    bytes: Buffer
    kind: AssetKind
    contentType: string
    source?: AssetRecord['source']
    blueprintId?: string
    tags: string[]
    parentAssetId?: string
    metadata?: AssetRecord['metadata']
  }) {
    if (!this.config.objectStorage) throw new Error('object_storage_not_configured')
    if (input.bytes.length === 0 || input.bytes.length > 16 * 1024 * 1024) throw new Error('asset_size_out_of_range')
    const extension = extensionFor(input.contentType)
    const digest = createHash('sha256').update(input.bytes).digest('hex').slice(0, 16)
    const assetId = `${input.kind}-${digest}`
    const objectKey = `star-abyss/${input.kind}/${assetId}.${extension}`
    if (!this.config.objectStorage.mockUpload) {
      await putTosObject(this.config.objectStorage, objectKey, input.bytes, input.contentType)
    }
    const record: AssetRecord = {
      assetId,
      kind: input.kind,
      objectKey,
      publicUrl: `${this.config.objectStorage.publicBaseUrl}/${objectKey.split('/').map(encodeURIComponent).join('/')}`,
      contentType: input.contentType,
      byteSize: input.bytes.length,
      source: input.source ?? (input.kind === 'motion-frame' || input.kind === 'spine-handoff' ? 'derived' : 'ark-seedream'),
      createdAt: new Date().toISOString(),
      tags: [...new Set(input.tags)].slice(0, 24),
      blueprintId: input.blueprintId,
      parentAssetId: input.parentAssetId,
      metadata: input.metadata ?? {},
    }
    await this.store.recordAsset(record)
    return record
  }

  async splitAnimationSheet(input: { sheet: Buffer; motions: string[]; blueprintId: string; parentAssetId: string; tags: string[] }) {
    const image = sharp(input.sheet, { failOn: 'none' })
    const metadata = await image.metadata()
    if (!metadata.width || !metadata.height || metadata.width < 64 || metadata.height < 64) throw new Error('sprite_sheet_dimensions_invalid')
    const motions = input.motions.slice(0, 5)
    const columns = 5
    const rows = 5
    const cellWidth = Math.floor(metadata.width / columns)
    const cellHeight = Math.floor(metadata.height / rows)
    return Promise.all(motions.flatMap((motion, row) => Array.from({ length: columns }, (_, frame) => ({ motion, row, frame }))).map(async ({ motion, row, frame }) => {
      const left = frame * cellWidth
      const top = row * cellHeight
      const bytes = await sharp(input.sheet, { failOn: 'none' })
        .extract({ left, top, width: cellWidth, height: cellHeight })
        .webp({ quality: 88 })
        .toBuffer()
      return this.storeBuffer({
        bytes,
        kind: 'motion-frame',
        contentType: 'image/webp',
        blueprintId: input.blueprintId,
        parentAssetId: input.parentAssetId,
        tags: [...input.tags, motion, `frame-${frame + 1}`],
        metadata: { motion, frame, sheetLayout: '5x5', sourceWidth: metadata.width, sourceHeight: metadata.height },
      })
    }))
  }
}

function extensionFor(contentType: string) {
  if (contentType.includes('webp')) return 'webp'
  if (contentType.includes('jpeg')) return 'jpg'
  if (contentType.includes('json')) return 'json'
  return 'png'
}

async function putTosObject(
  storage: NonNullable<RuntimeConfig['objectStorage']>,
  objectKey: string,
  body: Buffer,
  contentType: string,
) {
  const endpoint = storage.endpoint.replace(/^https?:\/\//, '')
  const host = storage.addressingStyle === 'virtual' ? `${storage.bucket}.${endpoint}` : endpoint
  const path = storage.addressingStyle === 'virtual'
    ? `/${encodeObjectKey(objectKey)}`
    : `/${encodeURIComponent(storage.bucket)}/${encodeObjectKey(objectKey)}`
  const date = tosDate()
  const shortDate = date.slice(0, 8)
  const payloadHash = 'UNSIGNED-PAYLOAD'
  const signedHeaders = 'host;x-tos-content-sha256;x-tos-date'
  const canonicalHeaders = `host:${host}\nx-tos-content-sha256:${payloadHash}\nx-tos-date:${date}\n`
  const canonicalRequest = ['PUT', path, '', canonicalHeaders, signedHeaders, payloadHash].join('\n')
  const scope = `${shortDate}/${storage.region}/tos/request`
  const stringToSign = ['TOS4-HMAC-SHA256', date, scope, sha256(canonicalRequest)].join('\n')
  const signingKey = hmac(hmac(hmac(hmac(storage.accessKeySecret, shortDate), storage.region), 'tos'), 'request')
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex')
  const authorization = `TOS4-HMAC-SHA256 Credential=${storage.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), storage.readTimeoutMs)
  try {
    const response = await fetch(`https://${host}${path}`, {
      method: 'PUT',
      headers: {
        authorization,
        'content-type': contentType,
        'cache-control': 'public, max-age=31536000, immutable',
        'x-tos-date': date,
        'x-tos-content-sha256': payloadHash,
      },
      body: body as unknown as BodyInit,
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`tos_upload_${response.status}`)
  } finally {
    clearTimeout(timeout)
  }
}

function encodeObjectKey(key: string) {
  return key.split('/').map((part) => encodeURIComponent(part).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)).join('/')
}

function tosDate() { return new Date().toISOString().replace(/\..+/, '').replace(/[-:]/g, '') + 'Z' }
function sha256(value: string) { return createHash('sha256').update(value).digest('hex') }
function hmac(key: string | Buffer, value: string) { return createHmac('sha256', key).update(value).digest() }
