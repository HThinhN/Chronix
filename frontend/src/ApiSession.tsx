import { useEffect, useState } from 'react'
import { api, ApiError, errorMessage } from './api/client'
import ApiStatus from './api/ApiStatus'
import { applyStudyChange } from './api/entries'
import { loadDirectory, loadProfile, toUnits } from './api/model'
import type { ProfileSummary } from './types/profile'
import type { ReportProfile } from './utils/reports'
import Header from './components/layout/Header/Header'
import FirstLaunch from './pages/FirstLaunch/FirstLaunch'
import Register from './pages/Register/Register'
import Login from './pages/Login/Login'
import Workspace from './pages/Workspace/Workspace'

export default function ApiSession() {
  const [profiles, setProfiles] = useState<ProfileSummary[] | null>(null)
  const [selectedId, select] = useState<string>()
  const [screen, setScreen] = useState<'login' | 'register' | 'workspace'>('login')
  const [detail, setDetail] = useState<ReportProfile>()
  const [fatal, setFatal] = useState('')
  const selected = profiles?.find(profile => profile.id === selectedId)

  useEffect(() => {
    let cancelled = false
    loadDirectory().then(next => {
      if (cancelled) return
      setProfiles(next)
      select(next.find(profile => profile.status === 'ACTIVE')?.id ?? next[0]?.id)
    }).catch(error => { if (!cancelled) setFatal(errorMessage(error)) })
    return () => { cancelled = true }
  }, [])

  async function refresh(id?: string) {
    try {
      const [directory, profile] = await Promise.all([loadDirectory(), id ? loadProfile(id) : undefined])
      setProfiles(directory)
      select(current => directory.some(profile => profile.id === current) ? current
        : directory.find(profile => profile.status === 'ACTIVE')?.id ?? directory[0]?.id)
      setDetail(profile)
    } catch (error) {
      // A write may already have committed. Do not leave editable stale data on screen.
      setFatal('Unable to reload server data. Refresh before making another change. ' + errorMessage(error))
      throw error
    }
  }

  async function change<T>(action: () => Promise<T>, id?: string): Promise<T> {
    let result: T
    try {
      result = await action()
    } catch (error) {
      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
        setFatal('The change could not be confirmed. Refresh to check server data before retrying. ' + errorMessage(error))
      }
      throw error
    }
    await refresh(id)
    return result
  }

  if (fatal || !profiles) return <ApiStatus error={fatal} onRetry={() => window.location.reload()} />
  const canRegister = !profiles.some(profile => profile.status === 'ACTIVE')
  if (screen === 'workspace' && detail) return <div className="app">
    <Workspace key={detail.id} profiles={profiles} profile={detail} openProfile={false} persistedPortal
      onArchive={async (next, studyChange) => {
        const id = detail.id
        if (studyChange) {
          await change(() => applyStudyChange(id, studyChange), id)
        } else if (next.completed && !detail.archive?.completed) {
          await change(() => api.completeArchive(id), id)
        } else {
          await change(() => api.saveArchive(id, { startDate: next.start, endDate: next.end }), id)
        }
      }}
      onWeeks={async (weeks, index, studyChange) => {
        const id = detail.id
        const next = weeks[index]
        const previous = detail.weeks?.[index]
        const range = { startDate: next.start, endDate: next.end }
        if (!previous) await change(() => api.createWeek(id, range), id)
        else {
          if (!previous.id) throw new Error('Missing server week ID. Refresh and try again.')
          const weekId = previous.id
          if (studyChange) await change(() => applyStudyChange(id, studyChange, weekId), id)
          else if (next.closed && !previous.closed) {
            const result = await change(() => api.closeWeek(id, weekId), id)
            return { balance: toUnits(result.balance), status: result.status, charged: result.charged }
          } else await change(() => api.editWeek(id, weekId, range), id)
        }
      }}
      onLogout={() => { setDetail(undefined); setScreen('login') }}
      onDelete={async () => {
        await change(() => api.deleteAccount(detail.id))
        setScreen('login')
      }} onPermanentDelete={async () => {
        await change(() => api.permanentlyDeleteAccount(detail.id))
        setScreen('login')
      }} />
  </div>

  return <div className="app">
    <Header />
    {screen === 'register' && canRegister ? <Register history={profiles}
      onCancel={() => setScreen('login')}
      onCreate={async profile => {
        const account = await change(() => api.register({ name: profile.name, avatar: profile.avatar }))
        select(String(account.id))
        setScreen('login')
      }} />
      : selected ? <Login profiles={profiles} selected={selected} canRegister={canRegister}
        onRegister={() => setScreen('register')} onSelect={select}
        onLogin={async () => {
          await refresh(selected.id)
          setScreen('workspace')
        }} />
        : <FirstLaunch onCreateProfile={() => setScreen('register')} />}
  </div>
}
