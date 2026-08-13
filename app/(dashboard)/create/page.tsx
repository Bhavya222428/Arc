'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import {
  MAX_PHOTO_BYTES,
  MOMENTS_PER_MONTH,
  NOTE_LIMIT,
  PHOTO_STOP_BYTES,
  PHOTO_WARNING_BYTES,
  compressImage,
  creationMonths,
  monthLabel,
} from '@/lib/arc'

type PickedMoment = { id: string; file: File; preview: string; note: string }

export default function CreateMonthPage() {
  const router = useRouter()
  const months = creationMonths()
  const [month, setMonth] = useState(months[0])
  const [moments, setMoments] = useState<PickedMoment[]>([])
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [usedBytes, setUsedBytes] = useState(0)
  const progress = useMemo(() => step / 3 * 100, [step])
  const pickedBytes = moments.reduce((total, moment) => total + moment.file.size, 0)

  useEffect(() => {
    supabase.rpc('storage_status').then(({ data }) => setUsedBytes(Number(data?.[0]?.used_bytes || 0)))
  }, [])

  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (files.some(file => !file.type.startsWith('image/'))) { setError('Choose photos only.'); return }
    if (moments.length + files.length > MOMENTS_PER_MONTH) { setError(`Choose no more than ${MOMENTS_PER_MONTH} photos.`); return }
    setBusy(true); setError('')
    try {
      const compressed = await Promise.all(files.map(compressImage))
      const incomingBytes = compressed.reduce((total, file) => total + file.size, 0)
      if (usedBytes + pickedBytes + incomingBytes >= PHOTO_STOP_BYTES) throw new Error('Photo storage is full. No files were uploaded.')
      setMoments(current => [...current, ...compressed.map(file => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), note: '' }))])
    } catch (err) { setError(err instanceof Error ? err.message : 'Those photos could not be prepared.') }
    setBusy(false)
  }

  const remove = (index: number) => setMoments(current => {
    URL.revokeObjectURL(current[index].preview)
    return current.filter((_, itemIndex) => itemIndex !== index)
  })

  const move = (index: number, direction: -1 | 1) => setMoments(current => {
    const destination = index + direction
    if (destination < 0 || destination >= current.length) return current
    const next = [...current]
    ;[next[index], next[destination]] = [next[destination], next[index]]
    return next
  })

  const publish = async () => {
    if (moments.length !== MOMENTS_PER_MONTH) return
    setBusy(true); setError('')
    const uploaded: string[] = []
    let arcId = ''
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser()
      if (authError || !auth.user) throw new Error('Please sign in again.')
      const { data: storage } = await supabase.rpc('storage_status')
      const currentUsage = Number(storage?.[0]?.used_bytes || 0)
      if (currentUsage + pickedBytes >= PHOTO_STOP_BYTES) throw new Error('Photo storage is full. No files were uploaded.')

      const { data: existing } = await supabase.from('monthly_arcs').select('id').eq('owner_id', auth.user.id).eq('month_start', month).maybeSingle()
      if (existing) throw new Error(`${monthLabel(month)} already exists.`)

      const { data: arc, error: arcError } = await supabase.from('monthly_arcs').insert({ owner_id: auth.user.id, month_start: month, status: 'draft' }).select().single()
      if (arcError || !arc) throw arcError || new Error('Could not start this month.')
      arcId = arc.id

      const rows = []
      for (let index = 0; index < moments.length; index += 1) {
        const path = `${auth.user.id}/${arc.id}/${index + 1}-${crypto.randomUUID()}.jpg`
        const { error: uploadError } = await supabase.storage.from('at7-moments').upload(path, moments[index].file, { contentType: 'image/jpeg', upsert: false })
        if (uploadError) throw uploadError
        uploaded.push(path)
        const { data: shared, error: signError } = await supabase.storage.from('at7-moments').createSignedUrl(path, 60 * 60 * 24 * 190)
        if (signError || !shared?.signedUrl) throw signError || new Error('Could not secure a reveal photo.')
        rows.push({
          arc_id: arc.id,
          owner_id: auth.user.id,
          position: index + 1,
          storage_path: path,
          shared_url: shared.signedUrl,
          byte_size: moments[index].file.size,
          note: moments[index].note.trim() || null,
        })
      }

      const { error: momentsError } = await supabase.from('arc_moments').insert(rows)
      if (momentsError) throw momentsError
      const { error: publishError } = await supabase.from('monthly_arcs').update({ status: 'published' }).eq('id', arc.id)
      if (publishError) throw publishError
      moments.forEach(moment => URL.revokeObjectURL(moment.preview))
      router.replace(`/story/${arc.id}`)
    } catch (err) {
      if (uploaded.length) await supabase.storage.from('at7-moments').remove(uploaded)
      if (arcId) await supabase.from('monthly_arcs').delete().eq('id', arcId)
      setError(err instanceof Error ? err.message : 'Could not create this month.')
      setBusy(false)
    }
  }

  return <main className="page narrow">
    <div className="field month-choice">
      <label htmlFor="month">Month</label>
      <select id="month" value={month} onChange={event => setMonth(event.target.value)} disabled={moments.length > 0}>
        {months.map(value => <option value={value} key={value}>{monthLabel(value)}{value === '2026-07-01' ? ' | family backfill' : ''}</option>)}
      </select>
    </div>
    <p className="eyebrow">{monthLabel(month)} | {Math.round(pickedBytes / 1000)} KB selected</p>
    <h1 className="title">{step === 1 ? 'Pick 7' : step === 2 ? 'Arrange' : 'Add notes'}</h1>
    <p className="lede">Each photo is privately compressed below 500 KB. Photos are retained for six months.</p>
    {usedBytes >= PHOTO_WARNING_BYTES && <div className="storage-warning">Storage is nearing its free limit. Older photos will be cleared first.</div>}
    <div className="progress-line"><span style={{ width: `${progress}%` }} /></div>
    {error && <div className="error" role="alert">{error}</div>}

    {step === 1 && <>
      <label className="picker">
        <input type="file" accept="image/*" multiple onChange={choose} disabled={busy || moments.length === MOMENTS_PER_MONTH} />
        <span><strong>{busy ? 'Preparing photos...' : `${moments.length} / ${MOMENTS_PER_MONTH}`}</strong><br /><span className="lede">Tap to choose photos</span></span>
      </label>
      {moments.length > 0 && <Editor moments={moments} remove={remove} />}
      <div className="button-row"><button className="button" disabled={moments.length !== MOMENTS_PER_MONTH || busy} onClick={() => setStep(2)}>Arrange</button></div>
    </>}

    {step === 2 && <>
      <div className="editor-grid">{moments.map((moment, index) => <div className="moment-editor" key={moment.id}>
        <img src={moment.preview} alt={`Moment ${index + 1}`} /><div className="moment-number">{index + 1}</div>
        <div className="moment-controls"><button className="icon-button" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move earlier">&larr;</button><button className="icon-button" disabled={index === moments.length - 1} onClick={() => move(index, 1)} aria-label="Move later">&rarr;</button></div>
      </div>)}</div>
      <div className="button-row"><button className="button secondary" onClick={() => setStep(1)}>Back</button><button className="button" onClick={() => setStep(3)}>Add notes</button></div>
    </>}

    {step === 3 && <>
      <div className="editor-grid">{moments.map((moment, index) => <div className="moment-editor" key={moment.id}>
        <img src={moment.preview} alt={`Moment ${index + 1}`} /><div className="moment-number">{index + 1}</div>
        <textarea className="moment-note" rows={2} maxLength={NOTE_LIMIT} placeholder="Add a note" aria-label={`Note for moment ${index + 1}`} value={moment.note} onChange={event => setMoments(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, note: event.target.value } : item))} />
      </div>)}</div>
      <div className="button-row"><button className="button secondary" disabled={busy} onClick={() => setStep(2)}>Back</button><button className="button" disabled={busy} onClick={publish}>{busy ? 'Saving securely...' : `Complete ${monthLabel(month, false)}`}</button></div>
    </>}
  </main>
}

function Editor({ moments, remove }: { moments: PickedMoment[]; remove: (index: number) => void }) {
  return <div className="editor-grid">{moments.map((moment, index) => <div className="moment-editor" key={moment.id}>
    <img src={moment.preview} alt={`Selected moment ${index + 1}`} /><div className="moment-number">{index + 1}</div>
    <div className="moment-controls"><button className="icon-button" onClick={() => remove(index)} aria-label={`Remove photo ${index + 1}`}>&times;</button></div>
    <div className="file-size">{Math.ceil(moment.file.size / 1000)} KB / {MAX_PHOTO_BYTES / 1000} KB</div>
  </div>)}</div>
}

