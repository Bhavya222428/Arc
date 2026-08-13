'use client'

import { useEffect, useState } from 'react'
import { supabase, type FutureLetter } from '@/lib/supabase'
import { countdown, revealLabel } from '@/lib/arc'

export default function LaterPage() {
  const [letters, setLetters] = useState<FutureLetter[]>([])
  const [open, setOpen] = useState<FutureLetter | null>(null)
  const [form, setForm] = useState({ title: '', content: '', recipientEmail: '', recipientName: '', unlockDate: '', unlockTime: '19:00' })
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [, tick] = useState(0)

  const load = async () => {
    const { data } = await supabase.from('future_letters').select('*').order('unlock_at')
    setLetters(data || [])
  }
  useEffect(() => { load(); const timer = window.setInterval(() => tick(value => value + 1), 30_000); return () => window.clearInterval(timer) }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage('')
    if (!form.unlockDate) { setMessage('Choose an opening date.'); setBusy(false); return }
    const { data: sessionData } = await supabase.auth.getSession()
    const session = sessionData.session
    if (!session) { setBusy(false); return }
    const toSelf = !form.recipientEmail.trim()
    const recipientEmail = toSelf ? session.user.email! : form.recipientEmail.trim().toLowerCase()
    const recipientLabel = toSelf ? 'Future me' : form.recipientName.trim() || recipientEmail
    const unlockDate = new Date(`${form.unlockDate}T${form.unlockTime}:00+05:30`)
    if (!Number.isFinite(unlockDate.getTime())) { setMessage('Choose a valid opening date and time.'); setBusy(false); return }
    const unlockAt = unlockDate.toISOString()
    const senderName = session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'Someone'
    const { error } = await supabase.from('future_letters').insert({
      user_id: session.user.id,
      sender_name: senderName,
      title: form.title.trim(),
      content: form.content.trim(),
      recipient_email: recipientEmail,
      recipient_label: recipientLabel,
      unlock_at: unlockAt,
      letter_type: toSelf ? 'goal' : 'personal',
    })
    if (error) setMessage(error.message)
    else {
      let delivered = true
      if (!toSelf) {
        const response = await fetch('/api/send-letter', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ recipientEmail, title: form.title.trim(), unlockAt }) })
        delivered = response.ok
      }
      setForm({ title: '', content: '', recipientEmail: '', recipientName: '', unlockDate: '', unlockTime: '19:00' })
      setMessage(delivered ? 'Sealed. The countdown has started and the email was sent.' : 'Sealed safely, but the notification email could not be sent.'); await load()
    }
    setBusy(false)
  }

  const remove = async (id: string) => { await supabase.from('future_letters').delete().eq('id', id); setOpen(null); await load() }

  return <main className="page narrow">
    <p className="eyebrow">Later</p>
    <h1 className="display">Worth waiting for.</h1>
    <p className="lede">The timer stays. Later stores text only, keeping the free photo allowance reserved for your monthly seven.</p>

    <div className="section-head"><h2>Write a letter</h2></div>
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="letter-title">Title</label><input id="letter-title" maxLength={120} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} required /></div>
      <div className="field"><label htmlFor="letter-content">Your words</label><textarea id="letter-content" rows={6} maxLength={5000} value={form.content} onChange={event => setForm({ ...form, content: event.target.value })} required /></div>
      <div className="field"><label htmlFor="recipient-email">Recipient email | optional</label><input id="recipient-email" type="email" value={form.recipientEmail} onChange={event => setForm({ ...form, recipientEmail: event.target.value })} placeholder="Leave blank for future you" /></div>
      {form.recipientEmail && <div className="field"><label htmlFor="recipient-name">Recipient name</label><input id="recipient-name" value={form.recipientName} onChange={event => setForm({ ...form, recipientName: event.target.value })} /></div>}
      <div className="date-row"><div className="field"><label htmlFor="unlock-date">Opens on</label><input id="unlock-date" type="date" min={new Date().toISOString().slice(0, 10)} value={form.unlockDate} onChange={event => setForm({ ...form, unlockDate: event.target.value })} required /></div><div className="field"><label htmlFor="unlock-time">India time</label><input id="unlock-time" type="time" value={form.unlockTime} onChange={event => setForm({ ...form, unlockTime: event.target.value })} required /></div></div>
      <button className="button" disabled={busy}>{busy ? 'Sealing...' : 'Seal for later'}</button>
      {message && <p className="lede" role="status">{message}</p>}
    </form>

    <div className="section-head"><h2>Your letters</h2></div>
    {letters.length === 0 ? <div className="empty">Nothing is waiting yet.</div> : letters.map(letter => {
      const unlocked = new Date(letter.unlock_at).getTime() <= Date.now()
      return <button className={`letter-card ${unlocked ? 'unlocked' : ''}`} key={letter.id} onClick={() => unlocked && setOpen(letter)}>
        <span><strong>{letter.title}</strong><small>{letter.recipient_label}</small></span>
        <span className="letter-time">{unlocked ? 'Open' : countdown(letter.unlock_at)}</span>
      </button>
    })}

    {open && <div className="modal-overlay" onClick={event => event.target === event.currentTarget && setOpen(null)}><article className="modal-content letter-open">
      <p className="eyebrow">Opened {revealLabel(open.unlock_at)}</p><h2>{open.title}</h2><p>{open.content}</p>
      <div className="button-row"><button className="button secondary" onClick={() => setOpen(null)}>Close</button>{open.user_id && <button className="button quiet" onClick={() => remove(open.id)}>Delete</button>}</div>
    </article></div>}
  </main>
}

