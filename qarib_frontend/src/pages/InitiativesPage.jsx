import { ArrowRight, CalendarDays, MapPin, Plus, Building2, Pencil, MessageCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { PortalLayout } from '../components/portal/PortalLayout'
import { InitiativeCover } from '../components/initiatives/InitiativeCover'
import { InitiativeCoverDialog } from '../components/initiatives/InitiativeCoverDialog'
import { fetchInitiatives, fetchRepresentativeInitiatives } from '../services/authApi'
import '../styles/initiatives.css'
import '../styles/initiatives-refresh.css'

export function InitiativesPage({ representative = false }) {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [organization, setOrganization] = useState('all')
  const [location, setLocation] = useState('all')
  const [status, setStatus] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const [period, setPeriod] = useState('all')
  const [preview, setPreview] = useState(null)
  const prefix = representative ? '/representative/initiatives' : '/citizen/initiatives'
  const user = JSON.parse(sessionStorage.getItem('qarib.user') || '{}')
  const visibleItems = useMemo(() => {
    if (!representative) return items.filter((item) =>
      (organization === 'all' || String(item.organization) === organization)
      && (location === 'all' || item.location === location)
      && (status === 'all' || item.phase === status))
    return items.filter((item) => period === 'all' || item.phase === period)
      .sort((a, b) => period === 'past' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))
  }, [items, organization, location, status, period, representative])
  const organizations = useMemo(() => [...new Map(items.map((item) => [String(item.organization), item.organization_official_name || item.organization_name])).entries()]
    .filter(([id, name]) => id !== 'undefined' && name).sort((a, b) => a[1].localeCompare(b[1])), [items])
  const locations = useMemo(() => [...new Set(items.map((item) => item.location).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [items])

  useEffect(() => {
    let active = true
    const action = representative ? fetchRepresentativeInitiatives() : fetchInitiatives()
    action.then((result) => { if (active) setItems(Array.isArray(result) ? result : result.results ?? []) })
      .catch(() => { if (active) setError('Could not load initiatives. Please try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [representative, retryKey])

  useEffect(() => {
    if (!representative) return undefined
    const timer = window.setInterval(() => setRetryKey((value) => value + 1), 60_000)
    return () => window.clearInterval(timer)
  }, [representative])

  function retry() { setLoading(true); setError(''); setRetryKey((value) => value + 1) }

  return <PortalLayout expectedRole={representative ? 'representative' : 'citizen'}><div className={`portal-content initiatives-page ${representative ? 'initiatives-page--representative' : 'initiatives-page--citizen'}`}>
    <header className="initiatives-heading"><div>{!representative ? <span>Qarib community</span> : null}<h1>{representative ? 'My initiatives' : 'Initiatives'}</h1><p>{representative ? 'Manage your organization’s initiatives.' : 'Explore initiatives in your community.'}</p></div></header>
    {representative ? <><div className="initiative-organization"><span className="initiative-organization-icon"><Building2 size={29} /></span><div><strong>{user.organization_name || 'Your organization'}</strong><small>Manage your organization’s initiatives</small></div></div><button type="button" className="initiative-primary initiative-add" onClick={() => navigate(`${prefix}/new`)}><Plus size={19} /> Add initiative</button><div className="initiative-tabs" role="group" aria-label="Filter by phase">{['all', 'upcoming', 'ongoing', 'past'].map((phase) => <button key={phase} type="button" className={period === phase ? 'active' : ''} aria-pressed={period === phase} onClick={() => setPeriod(phase)}>{phase[0].toUpperCase() + phase.slice(1)}</button>)}</div></> : null}
    {!representative ? <div className="initiative-filters initiative-filters--selects">
      <label><span>Filter by Organization</span><select value={organization} onChange={(event) => setOrganization(event.target.value)}><option value="all">All</option>{organizations.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label><span>Filter by Location</span><select value={location} onChange={(event) => setLocation(event.target.value)}><option value="all">All</option>{locations.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
      <label><span>Filter by Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All</option><option value="upcoming">Upcoming</option><option value="ongoing">Ongoing</option><option value="past">Past</option></select></label>
    </div> : null}
    {error ? <div role="alert" className="initiative-error">{error} <button type="button" onClick={retry}>Retry</button></div> : null}
    {loading ? <p className="initiative-empty">Loading initiatives...</p> : error ? null : visibleItems.length ? <div className="initiative-grid">{visibleItems.map((item) => representative ? <article className="initiative-card" key={item.id}><div className="initiative-card-main"><button className="initiative-cover-trigger" type="button" aria-label={`View full image for ${item.title}`} disabled={!item.has_cover_image} onClick={() => setPreview(item)}><InitiativeCover initiative={item} className="initiative-card-art" /></button><button className="initiative-card-details" type="button" onClick={() => navigate(`${prefix}/${item.id}`)} aria-label={`View ${item.title}`}><span className="initiative-card-copy"><strong>{item.title}</strong><small><CalendarDays size={16} /> {item.date} · {item.time?.slice(0, 5)}</small><small><MapPin size={16} /> {item.location}</small></span><ArrowRight className="initiative-card-arrow" size={19} /></button></div><div className="initiative-card-actions"><button type="button" onClick={() => navigate(`${prefix}/${item.id}/edit`)}><Pencil size={16} /> Edit</button><button type="button" onClick={() => navigate(`${prefix}/${item.id}#feedback`)}><MessageCircle size={16} /> View feedback</button></div></article> : <button className="initiative-card" key={item.id} type="button" onClick={() => navigate(`${prefix}/${item.id}`)}><InitiativeCover initiative={item} className="initiative-citizen-cover" /><span className="initiative-kind">Initiative</span><h2>{item.title}</h2><p>{item.description}</p><div><span><CalendarDays size={17} /> {item.date} · {item.time?.slice(0, 5)}</span><span><MapPin size={17} /> {item.location}</span></div><footer>{item.organization_name}<ArrowRight size={19} /></footer></button>)}</div> : <p className="initiative-empty">{representative ? `No ${period} initiatives yet.` : 'No initiatives found.'}</p>}
    {preview ? <InitiativeCoverDialog initiative={preview} onClose={() => setPreview(null)} /> : null}
  </div></PortalLayout>
}
