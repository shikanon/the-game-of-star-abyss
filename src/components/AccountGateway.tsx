import { ArrowRight, KeyRound, LogIn, Orbit, RefreshCcw, UserRoundPlus } from 'lucide-react'
import { useState } from 'react'
import { createOfflinePlayer, loginPlayer, registerPlayer } from '../account/client'
import { randomNickname } from '../account/names'
import type { PlayerAccount } from '../game/types'

type AccountGatewayProps = {
  onAuthenticated: (account: PlayerAccount) => void
}

export function AccountGateway({ onAuthenticated }: AccountGatewayProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState(() => randomNickname())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const account = mode === 'register'
        ? await registerPlayer({ email, password, nickname })
        : await loginPlayer({ email, password })
      onAuthenticated(account)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法完成账号操作。')
    } finally {
      setPending(false)
    }
  }

  return <main className="account-gateway">
    <div className="launcher-sky" aria-hidden="true" />
    <section className="account-intro">
      <div className="launcher-mark"><Orbit size={24} /><span>STAR ABYSS</span></div>
      <h1>把你的名字，<br />写进文明史。</h1>
      <p>昵称属于玩家，文明名属于这一局战役。一个身份可以留下多部彼此独立的创世史。</p>
    </section>
    <section className="account-card" aria-label="登录或注册">
      <div className="account-tabs" role="tablist" aria-label="账号操作">
        <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}><UserRoundPlus size={15} /> 注册</button>
        <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}><LogIn size={15} /> 登录</button>
      </div>
      <form onSubmit={submit}>
        <label><span>邮箱</span><input aria-label="账号邮箱" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
        <label><span>密码</span><input aria-label="账号密码" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="至少 8 位" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required /></label>
        {mode === 'register' && <label className="nickname-input"><span>玩家昵称</span><div><input aria-label="玩家昵称" value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={18} required /><button type="button" onClick={() => setNickname(randomNickname())} aria-label="换一个随机昵称"><RefreshCcw size={15} /></button></div><small>由「形容词 + 名词」随机组合，可在设置中随时修改。</small></label>}
        {error ? <p className="account-error" role="alert">{error}</p> : null}
        <button className="launcher-start" disabled={pending} type="submit">{pending ? '正在验证身份…' : mode === 'register' ? '创建身份，开始创世' : '进入星域'} <ArrowRight size={18} /></button>
      </form>
      <div className="offline-entry"><span><KeyRound size={13} /> 单机离线模式不上传账号数据</span><button type="button" onClick={() => onAuthenticated(createOfflinePlayer(nickname))}>离线进入</button></div>
    </section>
  </main>
}
