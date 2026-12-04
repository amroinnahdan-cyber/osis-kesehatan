import { useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Icon } from './ui'

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024

interface ReceiptPhotoPickerProps {
  photo: File | null
  onChange: (photo: File | null) => void
  onError: (message: string) => void
}

export function ReceiptPhotoPicker({ photo, onChange, onError }: ReceiptPhotoPickerProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  // Pratinjau memakai object URL; harus dilepas lagi supaya memori tidak menumpuk.
  useEffect(() => {
    if (!photo) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(photo)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      onError('File harus berupa gambar (JPG, PNG, atau WebP).')
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      onError('Ukuran gambar maksimal 5 MB. Kecilkan dulu fotonya.')
      return
    }
    onError('')
    onChange(file)
  }

  if (photo && previewUrl) {
    return (
      <div className="photo-preview">
        <img src={previewUrl} alt="Pratinjau foto struk" />
        <div className="photo-meta">
          <strong>{photo.name}</strong>
          <span>{Math.max(1, Math.round(photo.size / 1024))} KB</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
            <Icon name="trash" size={13} /> Hapus gambar
          </button>
        </div>
      </div>
    )
  }

  return (
    <input
      className="input"
      type="file"
      accept="image/*"
      onChange={handleChange}
      aria-label="Pilih foto struk"
    />
  )
}
