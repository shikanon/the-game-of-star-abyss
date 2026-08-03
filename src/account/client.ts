import type { PlayerAccount } from '../game/types'
import { randomNickname } from './names'

const offlineAccountKey = 'star-abyss-offline-account-v1'

type AccountPayload = {
  userId: string
  email: string
  nickname: string
  bgmVolume: number
}

export async function restorePlayerAccount(): Promise<PlayerAccount | null> {
  if (import.meta.env.VITE_ACCOUNT_API_ENABLED !== 'false') {
    try {
      const response = await fetch('/api/account/me', { credentials: 'include' })
      if (response.ok) return toAccount(await response.json() as AccountPayload)
    } catch {
      // A full solo campaign remains playable without the optional BFF. The
      // offline identity is labelled as such and never claims to be an account.
    }
  }
  return readOfflineAccount()
}

export async function registerPlayer(input: { email: string; password: string; nickname: string }) {
  const response = await accountFetch('/api/account/register', {
    method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'include', body: JSON.stringify(input),
  })
  return toAccount((await response.json()) as AccountPayload)
}

export async function loginPlayer(input: { email: string; password: string }) {
  const response = await accountFetch('/api/account/login', {
    method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'include', body: JSON.stringify(input),
  })
  return toAccount((await response.json()) as AccountPayload)
}

export async function updatePlayerSettings(account: PlayerAccount, input: { nickname: string; bgmVolume: number }) {
  const nickname = input.nickname.trim().slice(0, 18) || randomNickname()
  const bgmVolume = normalizeVolume(input.bgmVolume)
  if (account.mode === 'offline') {
    const next = { ...account, nickname, bgmVolume }
    writeOfflineAccount(next)
    return next
  }
  const response = await accountFetch('/api/account/me', {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, credentials: 'include', body: JSON.stringify({ nickname, bgmVolume }),
  })
  return toAccount((await response.json()) as AccountPayload)
}

export async function logoutPlayer(account: PlayerAccount | null) {
  if (account?.mode === 'offline') {
    localStorage.removeItem(offlineAccountKey)
    return
  }
  if (import.meta.env.VITE_ACCOUNT_API_ENABLED === 'false') return
  try {
    await fetch('/api/account/logout', { method: 'POST', credentials: 'include' })
  } catch {
    // Clearing the page state still prevents local account leakage when a
    // development BFF has been stopped.
  }
}

export function createOfflinePlayer(nickname = randomNickname()): PlayerAccount {
  const account: PlayerAccount = {
    userId: `offline-${randomId()}`,
    nickname: nickname.trim().slice(0, 18) || randomNickname(),
    bgmVolume: .6,
    mode: 'offline',
  }
  writeOfflineAccount(account)
  return account
}

async function accountFetch(path: string, init: RequestInit) {
  if (import.meta.env.VITE_ACCOUNT_API_ENABLED === 'false') throw new Error('账号服务在当前离线模式不可用')
  let response: Response
  try {
    response = await fetch(path, init)
  } catch {
    throw new Error('无法连接账号服务，请启动本地 BFF 或选择离线身份。')
  }
  if (response.ok) return response
  const payload = await response.json().catch(() => ({})) as { code?: string }
  const messages: Record<string, string> = {
    email_taken: '该邮箱已注册，请直接登录。', invalid_credentials: '邮箱或密码不正确。', unauthorized: '登录状态已失效，请重新登录。',
  }
  throw new Error(messages[payload.code ?? ''] ?? '账号服务暂时不可用，请稍后重试。')
}

function toAccount(payload: AccountPayload): PlayerAccount {
  return {
    userId: payload.userId,
    email: payload.email,
    nickname: payload.nickname,
    bgmVolume: normalizeVolume(payload.bgmVolume),
    mode: 'account',
  }
}

function readOfflineAccount() {
  try {
    const parsed = JSON.parse(localStorage.getItem(offlineAccountKey) ?? 'null') as Partial<PlayerAccount> | null
    if (!parsed || parsed.mode !== 'offline' || typeof parsed.userId !== 'string' || typeof parsed.nickname !== 'string') return null
    return { userId: parsed.userId, nickname: parsed.nickname.slice(0, 18) || randomNickname(), bgmVolume: normalizeVolume(parsed.bgmVolume), mode: 'offline' } satisfies PlayerAccount
  } catch {
    return null
  }
}

function writeOfflineAccount(account: PlayerAccount) {
  localStorage.setItem(offlineAccountKey, JSON.stringify(account))
}

function normalizeVolume(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : .6
}

function randomId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
