import { ArrowLeft, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { PortalLayout } from '../components/portal/PortalLayout'
import { fetchRepresentativeInitiative, saveRepresentativeInitiative } from '../services/authApi'
import '../styles/initiatives.css'

const empty = { kind: 'event', title: '', description: '', date: '', time: '', location: '' }

export function InitiativeEditorPage() {
  const { initiativeId } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!initiativeId) return
    let active = true
    fetchRepresentativeInitiative(initiativeId).then((item) => { if (active) setForm({ kind: item.kind, title: item.title, description: item.description, date: item.date, time: item.time?.slice(0, 5), location: item.location }) })
      .catch(() => { if (active) setError('Could not load this initiative.') })
    return () => { active = false }
  }, [initiativeId])

  async function save(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const result = await saveRepresentativeInitiative(initiativeId, form)
      navigate(`/representative/initiatives/${result.id}`, { replace: true })
    } catch (cause) {
      const fields = cause.errors || {}
      setError(Object.values(fields).flat().find((value) => typeof value === 'string') || cause.message || 'Could not save the initiative.')
    } finally { setBusy(false) }
  }

  return <PortalLayout expectedRole="representative"><div className="portal-content initiatives-page"><button className="initiative-back" type="button" onClick={() => navigate('/representative/initiatives')}><ArrowLeft size={18} /> Back to initiatives</button><section className="initiative-detail"><h1>{initiativeId ? 'Edit initiative' : 'Add initiative'}</h1><form className="initiative-form" onSubmit={save}><label>Type<select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}><option value="event">Event</option><option value="project">Project</option></select></label><label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label>Description<textarea required rows={5} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><div className="initiative-form-row"><label>Date<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label><label>Time<input required type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} /></label></div><label>Location<input required maxLength={255} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City or area" /></label>{error ? <p role="alert" className="initiative-error">{error}</p> : null}<button className="initiative-primary" disabled={busy} type="submit"><Save size={18} /> {busy ? 'Saving...' : 'Publish initiative'}</button></form></section></div></PortalLayout>
}
