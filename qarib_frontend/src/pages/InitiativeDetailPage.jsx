import { ArrowLeft, CalendarDays, MapPin, MessageSquareText, Pencil, Star, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { PortalLayout } from '../components/portal/PortalLayout'
import { InitiativeCover } from '../components/initiatives/InitiativeCover'
import { InitiativeCoverDialog } from '../components/initiatives/InitiativeCoverDialog'
import { DeleteInitiativeDialog } from '../components/initiatives/DeleteInitiativeDialog'
import { deleteRepresentativeInitiative, fetchInitiative, fetchInitiativeFeedback, fetchRepresentativeInitiative, submitInitiativeFeedback } from '../services/authApi'
import '../styles/initiatives.css'
import '../styles/initiative-feedback-rating.css'

export function InitiativeDetailPage({ representative = false }) {
  const { initiativeId } = useParams()
  const navigate = useNavigate()
  const prefix = representative ? '/representative/initiatives' : '/citizen/initiatives'
  const [item, setItem] = useState(null)
  const [feedback, setFeedback] = useState([])
  const [text, setText] = useState('')
  const [rating, setRating] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  useEffect(() => {
    let active = true
    const load = representative ? fetchRepresentativeInitiative : fetchInitiative
    load(initiativeId).then((result) => { if (active) setItem(result) }).catch(() => { if (active) setError('Could not load this initiative.') })
    if (representative) fetchInitiativeFeedback(initiativeId).then((result) => { if (active) setFeedback(Array.isArray(result) ? result : result.results ?? []) }).catch(() => { if (active) setError('Could not load feedback.') })
    return () => { active = false }
  }, [initiativeId, representative])

  async function sendFeedback(event) {
    event.preventDefault()
    if (!rating) return setError('Please choose a star rating first.')
    setBusy(true); setError(''); setMessage('')
    try {
      await submitInitiativeFeedback(initiativeId, rating, text.trim())
      setItem((current) => ({ ...current, my_rating: rating,
        average_rating: ((Number(current.average_rating || 0) * Number(current.rating_count || 0)) + rating) / (Number(current.rating_count || 0) + 1),
        rating_count: Number(current.rating_count || 0) + 1 }))
      setRating(0); setText(''); setMessage('Thank you for rating this initiative!')
    }
    catch { setError('Could not send feedback. Please try again.') }
    finally { setBusy(false) }
  }

  async function remove() {
    setBusy(true); setError('')
    try { await deleteRepresentativeInitiative(initiativeId); setDeleteOpen(false); navigate(prefix, { replace: true }) }
    catch { setError('Could not delete this initiative. Please try again.'); setBusy(false) }
  }

  return <PortalLayout expectedRole={representative ? 'representative' : 'citizen'}><div className="portal-content initiatives-page">
    <button className="initiative-back" type="button" onClick={() => navigate(prefix)}><ArrowLeft size={18} /> Back to initiatives</button>
    {error ? <p className="initiative-error" role="alert">{error}</p> : null}
    {!item ? error ? null : <p className="initiative-empty">Loading initiative...</p> : <><article className="initiative-detail">{item.has_cover_image ? representative ? <button className="initiative-detail-cover-trigger" type="button" onClick={() => setPreviewOpen(true)} aria-label={`View full image for ${item.title}`}><InitiativeCover initiative={item} className="initiative-detail-cover" /></button> : <InitiativeCover initiative={item} className="initiative-detail-cover" /> : null}<span className="initiative-kind">{item.phase || 'Initiative'}</span><span className="initiative-kind">{item.kind}</span><h1>{item.title}</h1><p className="initiative-organizer">{item.organization_name}</p><div className="initiative-meta"><span><CalendarDays size={19} /> {item.date} at {item.time?.slice(0, 5)}{item.end_date ? ` – ${item.end_date} at ${item.end_time?.slice(0, 5)}` : ''}</span><span><MapPin size={19} /> {item.location}</span></div><p className="initiative-description">{item.description}</p>{representative ? <div className="initiative-actions"><button type="button" onClick={() => navigate(`${prefix}/${initiativeId}/edit`)}><Pencil size={18} /> Edit</button><button className="initiative-delete-button" type="button" disabled={busy} onClick={() => setDeleteOpen(true)}><Trash2 size={18} /> Delete</button></div> : null}</article>
      {!representative ? <section className="initiative-feedback initiative-rating-summary"><h2><Star size={22} /> Community rating</h2><div className="initiative-rating-summary-value"><strong>{item.rating_count ? Number(item.average_rating).toFixed(1) : '—'}</strong><span>out of 5 · {item.rating_count || 0} rating{item.rating_count === 1 ? '' : 's'}</span></div></section> : null}
      {representative ? <section id="feedback" className="initiative-feedback">
        <h2><MessageSquareText size={22} /> Citizen ratings</h2>
        {feedback.length ? feedback.map((entry) => <article key={entry.id}>
          <strong>{entry.citizen_name}</strong><time>{new Date(entry.created_at).toLocaleDateString()}</time>
          {entry.rating ? <div className="initiative-rating-display" aria-label={`${entry.rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((value) => <Star key={value} size={19} fill={value <= entry.rating ? 'currentColor' : 'none'} />)}</div> : <small className="initiative-legacy-feedback">Earlier written feedback</small>}
          {entry.text ? <p>{entry.text}</p> : null}
        </article>) : <p>No ratings yet.</p>}
      </section> : item.my_rating ? <section className="initiative-feedback"><h2><Star size={22} /> Your rating</h2><div className="initiative-rating-display" aria-label={`Your rating: ${item.my_rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((value) => <Star key={value} size={19} fill={value <= item.my_rating ? 'currentColor' : 'none'} />)}</div>{message ? <p role="status">{message}</p> : null}</section> : item.phase === 'past' && item.end_date && item.end_time ? <form className="initiative-feedback" onSubmit={sendFeedback}>
        <h2><Star size={22} /> Rate this initiative</h2>
        <p className="initiative-rating-hint">How was your experience?</p>
        <div className="initiative-rating-choices" role="group" aria-label="Star rating">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} star${value === 1 ? '' : 's'}`} aria-pressed={rating === value} onClick={() => { setRating(value); setError('') }}><Star size={31} fill={value <= rating ? 'currentColor' : 'none'} /></button>)}</div>
        <label htmlFor="initiative-feedback-text">Additional Feedback <span className="initiative-optional">(optional)</span></label>
        <textarea id="initiative-feedback-text" value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} rows={4} placeholder="Tell us more if you like..." />
        <button className="initiative-primary" disabled={busy} type="submit">{busy ? 'Sending...' : 'Submit rating'}</button>{message ? <p role="status">{message}</p> : null}
      </form> : null}</>}
    {previewOpen && item ? <InitiativeCoverDialog initiative={item} onClose={() => setPreviewOpen(false)} /> : null}
    {deleteOpen && item ? <DeleteInitiativeDialog title={item.title} busy={busy} onCancel={() => setDeleteOpen(false)} onConfirm={remove} /> : null}
  </div></PortalLayout>
}
