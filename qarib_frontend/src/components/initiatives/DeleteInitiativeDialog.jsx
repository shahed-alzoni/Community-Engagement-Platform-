import { Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'

import '../../styles/initiative-dialogs.css'

export function DeleteInitiativeDialog({ title, busy, onCancel, onConfirm }) {
  const cancelButton = useRef(null)

  useEffect(() => { cancelButton.current?.focus() }, [])

  return <div className="initiative-delete-backdrop" onMouseDown={(event) => { if (!busy && event.target === event.currentTarget) onCancel() }}>
    <section className="initiative-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="initiative-delete-title" aria-describedby="initiative-delete-description" onKeyDown={(event) => { if (!busy && event.key === 'Escape') onCancel() }}>
      <div className="initiative-delete-heading"><span><Trash2 size={23} /></span><h2 id="initiative-delete-title">Delete initiative?</h2></div>
      <p id="initiative-delete-description">“{title}” and its feedback will be permanently deleted. This cannot be undone.</p>
      <div className="initiative-delete-actions"><button ref={cancelButton} type="button" disabled={busy} onClick={onCancel}>Cancel</button><button type="button" disabled={busy} onClick={onConfirm}><Trash2 size={17} /> {busy ? 'Deleting...' : 'Delete initiative'}</button></div>
    </section>
  </div>
}
