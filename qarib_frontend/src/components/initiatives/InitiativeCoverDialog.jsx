import { X } from 'lucide-react'
import { useEffect } from 'react'

import { InitiativeCover } from './InitiativeCover'

export function InitiativeCoverDialog({ initiative, onClose }) {
  useEffect(() => {
    function handleKeyDown(event) { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!initiative) return null

  return <div className="initiative-cover-backdrop" onClick={onClose}>
    <div className="initiative-cover-dialog" role="dialog" aria-modal="true" aria-label={`${initiative.title} cover image`} onClick={(event) => event.stopPropagation()}>
      <button className="initiative-cover-close" type="button" aria-label="Close image" onClick={onClose}><X size={22} /></button>
      <InitiativeCover initiative={initiative} className="initiative-cover-full" />
    </div>
  </div>
}
