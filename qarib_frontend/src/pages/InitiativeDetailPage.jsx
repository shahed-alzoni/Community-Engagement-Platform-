import { ArrowLeft, CalendarDays, MapPin, MessageSquareText, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { PortalLayout } from '../components/portal/PortalLayout'
import { deleteRepresentativeInitiative, fetchInitiative, fetchInitiativeFeedback, fetchRepresentativeInitiative, submitInitiativeFeedback } from '../services/authApi'
import '../styles/initiatives.css'

export function InitiativeDetailPage({ representative = false }) {
  const { initiativeId } = useParams()
  const navigate = useNavigate()
  const prefix = representative ? '/representative/initiatives' : '/citizen/initiatives'
  const [item, setItem] = useState(null)
  const [feedback, setFeedback] = useState([])
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    const load = representative ? fetchRepresentativeInitiative : fetchInitiative
    load(initiativeId).then((result) => { if (active) setItem(result) }).catch(() => { if (active) setError('Could not load this initiative.') })
    if (representative) fetchInitiativeFeedback(initiativeId).then((result) => { if (active) setFeedback(Array.isArray(result) ? result : result.results ?? []) }).catch(() => { if (active) setError('Could not load feedback.') })
    return () => { active = false }
  }, [initiativeId, representative])

  async function sendFeedback(event) {
    event.preventDefault()
    if (!text.trim()) return setError('Please write your feedback first.')
    setBusy(true); setError(''); setMessage('')
    try { await submitInitiativeFeedback(initiativeId, text.trim()); setText(''); setMessage('Thank you for your feedback!') }
    catch { setError('Could not send feedback. Please try again.') }
    finally { setBusy(false) }
  }

  async function remove() {
    if (!window.confirm('Delete this initiative? This also removes its feedback.')) return
    setBusy(true); setError('')
    try { await deleteRepresentativeInitiative(initiativeId); navigate(prefix, { replace: true }) }
    catch { setError('Could not delete this initiative. Please try again.'); setBusy(false) }
  }

  return <PortalLayout expectedRole={representative ? 'representative' : 'citizen'}><div className="portal-content initiatives-page">
    <button className="initiative-back" type="button" onClick={() => navigate(prefix)}><ArrowLeft size={18} /> Back to initiatives</button>
    {error ? <p className="initiative-error" role="alert">{error}</p> : null}
    {!item ? error ? null : <p className="initiative-empty">Loading initiative...</p> : <><article className="initiative-detail"><span className={`initiative-kind initiative-kind--${item.kind}`}>{item.kind}</span><h1>{item.title}</h1><p className="initiative-organizer">{item.organization_name}</p><div className="initiative-meta"><span><CalendarDays size={19} /> {item.date} at {item.time?.slice(0, 5)}</span><span><MapPin size={19} /> {item.location}</span></div><p className="initiative-description">{item.description}</p>{representative ? <div className="initiative-actions"><button type="button" onClick={() => navigate(`${prefix}/${initiativeId}/edit`)}><Pencil size={18} /> Edit</button><button type="button" disabled={busy} onClick={remove}><Trash2 size={18} /> Delete</button></div> : null}</article>
      {representative ? <section className="initiative-feedback"><h2><MessageSquareText size={22} /> Citizen feedback</h2>{feedback.length ? feedback.map((entry) => <article key={entry.id}><strong>{entry.citizen_name}</strong><time>{new Date(entry.created_at).toLocaleDateString()}</time><p>{entry.text}</p></article>) : <p>No feedback yet.</p>}</section> : <form className="initiative-feedback" onSubmit={sendFeedback}><h2><MessageSquareText size={22} /> Share your feedback</h2><label htmlFor="initiative-feedback-text">Your feedback</label><textarea id="initiative-feedback-text" value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} rows={4} required /><button className="initiative-primary" disabled={busy} type="submit">{busy ? 'Sending...' : 'Send feedback'}</button>{message ? <p role="status">{message}</p> : null}</form>}</>}
  </div></PortalLayout>
}
