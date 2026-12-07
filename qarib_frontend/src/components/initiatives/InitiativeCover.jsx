import { ImageIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchInitiativeCover } from '../../services/authApi'

export function InitiativeCover({ initiative, className = '' }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!initiative?.has_cover_image) return undefined
    let active = true
    let objectUrl
    fetchInitiativeCover(initiative.id).then((blob) => {
      objectUrl = URL.createObjectURL(blob)
      if (active) setUrl(objectUrl)
      else URL.revokeObjectURL(objectUrl)
    }).catch(() => {})
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [initiative?.id, initiative?.has_cover_image, initiative?.cover_image_version])

  return <span className={`initiative-cover ${className}`}>{url ? <img src={url} alt="" /> : <ImageIcon size={34} aria-hidden="true" />}</span>
}
