'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { countdown, monthLabel, revealLabel, sha256, type Circle, type MonthlyArc } from '@/lib/arc'

type SealResult = { reveal_id: string; opens_at: string; is_open: boolean }

export default function MonthPage() {
  const { id } = useParams<{ id: string }>()
  const [arc, setArc] = useState<MonthlyArc | null>(null)
  const [circles, setCircles] = useState<Circle[]>([])
  const [circleId, setCircleId] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [revealAt, setRevealAt] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { ;(async () => {
    const [{ data }, { data: circleData }] = await Promise.all([
      supabase.from('monthly_arcs').select('*, arc_moments(*)').eq('id', id).eq('status', 'published').single(),
      supabase.from('circles').select('*, circle_members(*)').order('name'),
    ])
    if (data) {
      const moments = [...(data.arc_moments || [])].sort((a, b) => a.position - b.position)
      const signed = await Promise.all(moments.map(moment => supabase.storage.from('at7-moments').createSignedUrl(moment.storage_path, 3600)))
      moments.forEach((moment, index) => { moment.signedUrl = signed[index].data?.signedUrl })
      setArc({ ...data, moments })
    }
    setCircles((circleData || []) as Circle[])
    if (circleData?.[0]) setCircleId(circleData[0].id)
  })() }, [id])

  const seal = async () => {
    if (!arc || !circleId) return
    setBusy(true); setStatus('Adding your month to the circle...')
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) { setBusy(false); return }
    const { data, error } = await supabase.rpc('seal_arc_to_circle', { p_arc_id: arc.id, p_circle_id: circleId })
    if (error || !data?.[0]) { setStatus(error?.message || 'Could not prepare the reveal.'); setBusy(false); return }
    const reveal = data[0] as SealResult
    const { data: existing } = await supabase.from('share_links').select('token').eq('reveal_id', reveal.reveal_id).gt('expires_at', new Date().toISOString()).is('revoked_at', null).limit(1).maybeSingle()
    let token = existing?.token
    if (!token) {
      token = `${crypto.randomUUID().replaceAll('-', '')}${crypto.randomUUID().replaceAll('-', '')}`
      const expiresAt = new Date(new Date(arc.month_start).getTime() + 215 * 86_400_000)
      const { error: linkError } = await supabase.from('share_links').insert({ reveal_id: reveal.reveal_id, created_by: auth.user.id, token, token_hash: await sha256(token), expires_at: expiresAt.toISOString() })
      if (linkError) { setStatus(linkError.message); setBusy(false); return }
    }
    const url = `${window.location.origin}/share/${token}`
    setShareUrl(url); setRevealAt(reveal.opens_at)
    setStatus(reveal.is_open ? 'Your July reveal is open now.' : `Sealed. Everyone's completed month opens ${revealLabel(reveal.opens_at)}.`)

    if (reveal.is_open) {
      const { data: session } = await supabase.auth.getSession()
      const response = await fetch('/api/send-reveal', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.session?.access_token}` }, body: JSON.stringify({ revealId: reveal.reveal_id, shareUrl: url }) })
      setStatus(response.ok ? 'Your July reveal is open and the circle was emailed.' : 'Your reveal is open, but email delivery failed. Use Share private link for now.')
    }
    setBusy(false)
  }

  const share = async () => {
    if (navigator.share) await navigator.share({ title: `At 7 | ${arc ? monthLabel(arc.month_start) : ''}`, url: shareUrl })
    else { await navigator.clipboard.writeText(shareUrl); setStatus('Private link copied.') }
  }

  if (!arc) return <main className="page narrow"><div className="empty">Loading month...</div></main>

  return <main className="page narrow">
    <p className="eyebrow">{arc.month_start.slice(0, 4)} | 7 moments</p>
    <h1 className="display">{monthLabel(arc.month_start, false)}</h1>
    <div style={{ marginTop: 42 }}>{arc.moments?.map(moment => <figure className="moment-view" key={moment.id}>
      {moment.signedUrl && <img src={moment.signedUrl} alt={`Moment ${moment.position}`} />}
      {moment.note && <figcaption>{moment.note}</figcaption>}
    </figure>)}</div>

    <section className="share-panel">
      <p className="eyebrow">Circle reveal</p>
      <h2>Share this month together.</h2>
      {circles.length === 0 ? <p className="lede">Create a Family or Friends circle first.</p> : <>
        <div className="field"><label htmlFor="circle">Circle</label><select id="circle" value={circleId} onChange={event => setCircleId(event.target.value)}>{circles.map(circle => <option key={circle.id} value={circle.id}>{circle.name}</option>)}</select></div>
        <p className="lede">July opens immediately as your backfill. Other months wait until the 7th of the next month at 7:00 PM India time. Missing members never hold up the reveal.</p>
        <div className="button-row" style={{ marginTop: 18 }}><button className="button" disabled={busy} onClick={seal}>{busy ? 'Sealing...' : 'Add to circle reveal'}</button>{shareUrl && <button className="button secondary" onClick={share}>Share private link</button>}</div>
      </>}
      {revealAt && <div className="reveal-clock"><strong>{countdown(revealAt)}</strong><span>{revealLabel(revealAt)}</span></div>}
      {shareUrl && <div className="share-link">{shareUrl}</div>}
      {status && <p className="lede" role="status">{status}</p>}
    </section>
  </main>
}

