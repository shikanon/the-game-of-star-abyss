import { config as loadDotEnv } from 'dotenv'
import { z } from 'zod'

// Deployments normally inject env vars. The explicit file path keeps local
// provider simulation convenient without making a secret file part of the repo.
loadDotEnv({ path: process.env.ENV_FILE ?? '.env.local', override: false })

const optionalText = z.string().trim().min(1).optional().transform((value) => value || undefined)
const optionalUrl = z.string().url().optional().transform((value) => value || undefined)

const rawEnvironmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(8787),
  ARK_BASE_URL: z.string().url().default('https://ark.cn-beijing.volces.com/api/v3'),
  ARK_API_KEY: optionalText,
  ARK_LLM_MODEL: z.string().trim().min(1).default('doubao-seed-2-1-pro-260628'),
  ARK_IMAGE_MODEL: z.string().trim().min(1).default('doubao-seedream-5-0-pro-260628'),
  LLM_GATEWAY_URL: optionalUrl,
  LLM_GATEWAY_TOKEN: optionalText,
  IMAGE_GATEWAY_URL: optionalUrl,
  IMAGE_GATEWAY_TOKEN: optionalText,
  DATABASE_URL: optionalUrl,
  DATABASE_SSL: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
  DATABASE_SSL_REJECT_UNAUTHORIZED: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
  AUTHORITY_SIGNING_SECRET: optionalText,
  OBJECT_STORAGE_PROVIDER: optionalText,
  OBJECT_STORAGE_REGION: optionalText,
  OBJECT_STORAGE_ADDRESSING_STYLE: z.enum(['virtual', 'path']).default('virtual'),
  OBJECT_STORAGE_ACCESS_KEY_ID: optionalText,
  OBJECT_STORAGE_ACCESS_KEY_SECRET: optionalText,
  OBJECT_STORAGE_ENDPOINT: optionalText,
  OBJECT_STORAGE_BUCKET_NAME: optionalText,
  OBJECT_STORAGE_CDN_DOMAIN: optionalText,
  OBJECT_STORAGE_CONNECT_TIMEOUT: z.coerce.number().int().min(1).max(120).default(30),
  OBJECT_STORAGE_READ_TIMEOUT: z.coerce.number().int().min(1).max(300).default(120),
  OBJECT_STORAGE_MOCK_UPLOAD: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
})

export type RuntimeConfig = ReturnType<typeof loadRuntimeConfig>

export function loadRuntimeConfig() {
  const raw = rawEnvironmentSchema.parse(process.env)
  const objectStorageReady = Boolean(
    raw.OBJECT_STORAGE_PROVIDER === 'volcengine_tos'
    && raw.OBJECT_STORAGE_REGION
    && raw.OBJECT_STORAGE_ACCESS_KEY_ID
    && raw.OBJECT_STORAGE_ACCESS_KEY_SECRET
    && raw.OBJECT_STORAGE_ENDPOINT
    && raw.OBJECT_STORAGE_BUCKET_NAME,
  )
  const signingReady = Boolean(raw.AUTHORITY_SIGNING_SECRET && raw.AUTHORITY_SIGNING_SECRET.length >= 32)
  const arkReady = Boolean(raw.ARK_API_KEY)
  const productionRequirements = [
    !raw.DATABASE_URL && 'DATABASE_URL',
    !signingReady && 'AUTHORITY_SIGNING_SECRET (32+ chars)',
    !arkReady && 'ARK_API_KEY',
    !objectStorageReady && 'OBJECT_STORAGE_*',
  ].filter(Boolean) as string[]

  if (raw.NODE_ENV === 'production' && productionRequirements.length) {
    throw new Error(`Production configuration is incomplete: ${productionRequirements.join(', ')}`)
  }

  const cdnBaseUrl = raw.OBJECT_STORAGE_CDN_DOMAIN
    ? `https://${raw.OBJECT_STORAGE_CDN_DOMAIN.replace(/^https?:\/\//, '').replace(/\/$/, '')}`
    : objectStorageReady
      ? `https://${raw.OBJECT_STORAGE_BUCKET_NAME}.${raw.OBJECT_STORAGE_ENDPOINT}`
      : undefined

  return {
    env: raw.NODE_ENV,
    port: raw.PORT,
    ark: arkReady ? {
      baseUrl: raw.ARK_BASE_URL.replace(/\/$/, ''),
      apiKey: raw.ARK_API_KEY!,
      llmModel: raw.ARK_LLM_MODEL,
      imageModel: raw.ARK_IMAGE_MODEL,
    } : undefined,
    legacyGateway: {
      llmUrl: raw.LLM_GATEWAY_URL,
      llmToken: raw.LLM_GATEWAY_TOKEN,
      imageUrl: raw.IMAGE_GATEWAY_URL,
      imageToken: raw.IMAGE_GATEWAY_TOKEN,
    },
    database: raw.DATABASE_URL ? { url: raw.DATABASE_URL, ssl: raw.DATABASE_SSL, rejectUnauthorized: raw.DATABASE_SSL_REJECT_UNAUTHORIZED } : undefined,
    authoritySigningSecret: raw.AUTHORITY_SIGNING_SECRET ?? 'star-abyss-local-development-only',
    signingReady,
    objectStorage: objectStorageReady ? {
      provider: 'volcengine_tos' as const,
      region: raw.OBJECT_STORAGE_REGION!,
      accessKeyId: raw.OBJECT_STORAGE_ACCESS_KEY_ID!,
      accessKeySecret: raw.OBJECT_STORAGE_ACCESS_KEY_SECRET!,
      endpoint: raw.OBJECT_STORAGE_ENDPOINT!,
      bucket: raw.OBJECT_STORAGE_BUCKET_NAME!,
      addressingStyle: raw.OBJECT_STORAGE_ADDRESSING_STYLE,
      connectTimeoutMs: raw.OBJECT_STORAGE_CONNECT_TIMEOUT * 1000,
      readTimeoutMs: raw.OBJECT_STORAGE_READ_TIMEOUT * 1000,
      mockUpload: raw.OBJECT_STORAGE_MOCK_UPLOAD,
      publicBaseUrl: cdnBaseUrl!,
    } : undefined,
    productionRequirements,
  }
}
