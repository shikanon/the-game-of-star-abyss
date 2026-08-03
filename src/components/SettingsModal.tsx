import { FlaskConical, LogOut, RefreshCcw, SlidersHorizontal, Volume2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { randomNickname } from '../account/names'
import type { PlayerAccount } from '../game/types'

type SettingsModalProps = {
  account: PlayerAccount
  onClose: () => void
  onSave: (settings: { nickname: string; bgmVolume: number }) => Promise<void>
  onLogout: () => void
  onOpenBalance: () => void
}

export function SettingsModal({ account, onClose, onSave, onLogout, onOpenBalance }: SettingsModalProps) {
  const [nickname, setNickname] = useState(account.nickname)
  const [bgmVolume, setBgmVolume] = useState(account.bgmVolume)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setNickname(account.nickname)
    setBgmVolume(account.bgmVolume)
  }, [account])

  const save = async () => {
    setPending(true)
    setError('')
    try {
      await onSave({ nickname, bgmVolume })
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '设置未能保存。')
    } finally {
      setPending(false)
    }
  }

  return <div className="settings-modal" role="dialog" aria-modal="true" aria-label="游戏设置"><section>
    <button className="modal-close" onClick={onClose} aria-label="关闭设置"><X size={19} /></button>
    <div className="settings-title"><SlidersHorizontal size={21} /><span>游戏设置</span></div>
    <p>修改玩家身份与沉浸反馈；文明名与本局战役保持独立。</p>
    <label className="settings-field"><span>玩家昵称</span><div><input aria-label="设置中的玩家昵称" value={nickname} maxLength={18} onChange={(event) => setNickname(event.target.value)} /><button type="button" onClick={() => setNickname(randomNickname())} aria-label="换一个随机昵称"><RefreshCcw size={15} /></button></div><small>{account.mode === 'offline' ? '离线身份仅保存在这台设备。' : `已登录：${account.email}`}</small></label>
    <label className="volume-field"><span><Volume2 size={16} /> 背景音乐音量 <b>{Math.round(bgmVolume * 100)}%</b></span><input aria-label="背景音乐音量" type="range" min="0" max="100" value={Math.round(bgmVolume * 100)} onChange={(event) => setBgmVolume(Number(event.target.value) / 100)} /></label>
    <details className="settings-help"><summary>玩法与时间说明</summary><p>文明历从纪元0000年开始。前台实际游玩 6 秒折算为 1 个文明年；浏览器切到后台时，本地文明历暂停累计。</p><p>物种文字组件决定数值，生成形象只负责表现。第 4 层开始支持实时 4X 与 AI 托管。</p></details>
    <button className="settings-balance" onClick={onOpenBalance}><FlaskConical size={15} /><span>打开数值平衡实验室</span><small>组件 · 路线 · 对局</small></button>
    {error ? <p className="account-error" role="alert">{error}</p> : null}
    <button className="settings-save" onClick={() => void save()} disabled={pending}>{pending ? '正在保存…' : '保存设置'}</button>
    <button className="settings-logout" onClick={onLogout}><LogOut size={15} /> {account.mode === 'offline' ? '清除离线身份' : '退出登录'}</button>
  </section></div>
}
