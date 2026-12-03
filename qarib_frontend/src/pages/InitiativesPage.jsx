import { ArrowRight, CalendarDays, MapPin, Plus, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { PortalLayout } from '../components/portal/PortalLayout'
import { fetchInitiatives, fetchRepresentativeInitiatives } from '../services/authApi'
import '../styles/initiatives.css'

export function InitiativesPage({ representative = false }) {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [date, setDate] = useState('')
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const prefix = representative ? '/representative/initiatives' : '/citizen/initiatives'

  useEffect(() => {
    let active = true
    const action = representative ? fetchRepresentativeInitiatives() : fetchInitiatives({ date, location })
    action.then((result) => { if (active) setItems(Array.isArray(result) ? result : result.results ?? []) })
      .catch(() => { if (active) setError('Could not load initiatives. Please try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [representative, date, location, retryKey])

  function retry() { setLoading(true); setError(''); setRetryKey((value) => value + 1) }
  function changeDate(value) { setDate(value); setLoading(true); setError('') }
  function changeLocation(value) { setLocation(value); setLoading(true); setError('') }

  return <PortalLayout expectedRole={representative ? 'representative' : 'citizen'}><div className="portal-content initiatives-page">
    <header className="initiatives-heading"><div><span>Qarib community</span><h1>{representative ? 'Manage initiatives' : 'Initiatives & events'}</h1><p>{representative ? 'Publish projects and events for your organization.' : 'Explore projects and events in your community.'}</p></div>{representative ? <button type="button" className="initiative-primary" onClick={() => navigate(`${prefix}/new`)}><Plus size={18} /> Add initiative</button> : null}</header>
    {!representative ? <div className="initiative-filters"><label><CalendarDays size={18} /><span>Date</span><input type="date" value={date} onChange={(event) => changeDate(event.target.value)} /></label><label><MapPin size={18} /><span>Location</span><input value={location} onChange={(event) => changeLocation(event.target.value)} placeholder="Search by area" /></label><Search size={20} aria-hidden="true" /></div> : null}
    {error ? <div role="alert" className="initiative-error">{error} <button type="button" onClick={retry}>Retry</button></div> : null}
    {loading ? <p className="initiative-empty">Loading initiatives...</p> : items.length ? <div className="initiative-grid">{items.map((item) => <button className="initiative-card" key={item.id} type="button" onClick={() => navigate(`${prefix}/${item.id}`)}><span className={`initiative-kind initiative-kind--${item.kind}`}>{item.kind}</span><h2>{item.title}</h2><p>{item.description}</p><div><span><CalendarDays size={17} /> {item.date} · {item.time?.slice(0, 5)}</span><span><MapPin size={17} /> {item.location}</span></div><footer>{item.organization_name}<ArrowRight size={19} /></footer></button>)}</div> : <p className="initiative-empty">No initiatives found.</p>}
  </div></PortalLayout>
}
