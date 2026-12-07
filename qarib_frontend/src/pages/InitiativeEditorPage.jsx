import { ArrowLeft, CalendarDays, Camera, Clock3, ImagePlus, MapPin, Save } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { PortalLayout } from '../components/portal/PortalLayout'
import { InitiativeCover } from '../components/initiatives/InitiativeCover'
import { fetchRepresentativeInitiative, saveRepresentativeInitiative } from '../services/authApi'
import '../styles/initiatives.css'
import '../styles/initiatives-refresh.css'

const empty = { title: '', description: '', date: '', time: '', end_date: '', end_time: '', location: '', cover_image: undefined }

export function InitiativeEditorPage() {
  const { initiativeId } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [existing, setExisting] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const cameraInput = useRef(null)
  const fileInput = useRef(null)

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }
  }, [previewUrl])

  function chooseCover(file) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP photo. Videos are not supported.')
      return
    }
    setError('')
    setForm((current) => ({ ...current, cover_image: file }))
    setPreviewUrl(URL.createObjectURL(file))
    setPickerOpen(false)
  }

  useEffect(() => {
    if (!initiativeId) return
    let active = true
    fetchRepresentativeInitiative(initiativeId).then((item) => { if (active) { setExisting(item); setForm({ title: item.title, description: item.description, date: item.date, time: item.time?.slice(0, 5), end_date: item.end_date || '', end_time: item.end_time?.slice(0, 5) || '', location: item.location, cover_image: undefined }) } })
      .catch(() => { if (active) setError('Could not load this initiative.') })
    return () => { active = false }
  }, [initiativeId])

  async function save(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, value]) => value !== '' && value !== undefined))
      const result = await saveRepresentativeInitiative(initiativeId, payload)
      navigate(`/representative/initiatives/${result.id}`, { replace: true })
    } catch (cause) {
      const fields = cause.errors || {}
      setError(Object.values(fields).flat().find((value) => typeof value === 'string') || cause.message || 'Could not save the initiative.')
    } finally { setBusy(false) }
  }

  return <PortalLayout expectedRole="representative"><div className="portal-content initiatives-page initiative-editor">
    <div className="initiative-editor-heading"><button className="initiative-back" aria-label="Back to initiatives" type="button" onClick={() => navigate('/representative/initiatives')}><ArrowLeft size={22} /></button><h1>{initiativeId ? 'Edit initiative' : 'Add initiative'}</h1></div>
    <section className="initiative-detail"><form className="initiative-form" onSubmit={save}>
      <label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Give it a clear title" /></label>
      <label>Description<textarea required rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Tell the community what to expect" /></label>
      <div className="initiative-form-row"><label><span><CalendarDays size={16} /> Start date</span><input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label><label><span><Clock3 size={16} /> Start time</span><input required type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} /></label></div>
      <div className="initiative-form-row"><label><span><CalendarDays size={16} /> End date</span><input required={!initiativeId} type="date" min={form.date || undefined} value={form.end_date} onChange={(event) => setForm({ ...form, end_date: event.target.value })} /></label><label><span><Clock3 size={16} /> End time</span><input required={!initiativeId} type="time" value={form.end_time} onChange={(event) => setForm({ ...form, end_time: event.target.value })} /></label></div>
      <label><span><MapPin size={16} /> Location</span><input required maxLength={255} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City or area" /></label>
      <div className="initiative-cover-field"><span>Cover image <small>(one photo, optional)</small></span>
        {(!previewUrl || initiativeId) ? <div className="initiative-cover-picker"><button className="initiative-cover-upload" type="button" aria-expanded={pickerOpen} onClick={() => setPickerOpen((open) => !open)}><ImagePlus size={22} /><span>{initiativeId && (previewUrl || existing?.has_cover_image) ? 'Change cover image' : 'Choose cover image'}</span></button>
          {pickerOpen ? <div className="initiative-cover-menu" role="group" aria-label="Cover image source"><button type="button" onClick={() => cameraInput.current?.click()}><Camera size={19} /> Take photo</button><button type="button" onClick={() => fileInput.current?.click()}><ImagePlus size={19} /> Choose from files</button></div> : null}
        </div> : null}
        <input ref={cameraInput} className="initiative-cover-native-input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label="Take cover photo" onChange={(event) => { chooseCover(event.target.files?.[0]); event.target.value = '' }} />
        <input ref={fileInput} className="initiative-cover-native-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose cover photo" onChange={(event) => { chooseCover(event.target.files?.[0]); event.target.value = '' }} />
        {previewUrl ? <img className="initiative-cover-preview" src={previewUrl} alt="Selected cover preview" /> : existing?.has_cover_image ? <InitiativeCover initiative={existing} className="initiative-cover-preview" /> : null}
      </div>
      {error ? <p role="alert" className="initiative-error">{error}</p> : null}
      <div className="initiative-editor-actions"><button className="initiative-primary" disabled={busy} type="submit"><Save size={18} /> {busy ? 'Saving...' : initiativeId ? 'Save changes' : 'Publish initiative'}</button><button className="initiative-cancel" type="button" onClick={() => navigate('/representative/initiatives')}>Cancel</button></div>
    </form></section>
  </div></PortalLayout>
}
