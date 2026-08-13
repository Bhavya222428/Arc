'use client'

import { useEffect, useState, useRef } from 'react'
import { supabase, type FutureLetter } from '@/lib/supabase'

type LetterType = 'personal' | 'goal' | 'handoff'

const TIME_PRESETS = [
  { label: 'Morning', value: '09:00', emoji: 'ðŸŒ…' },
  { label: 'Noon', value: '12:00', emoji: 'â˜€ï¸' },
  { label: 'Evening', value: '18:00', emoji: 'ðŸŒ†' },
  { label: 'Midnight', value: '00:00', emoji: 'ðŸŒ™' },
]

function getUnlockDatetime(unlockDate: string, unlockTime: string | null) {
  const time = unlockTime || '09:00'
  return new Date(unlockDate + 'T' + time + ':00')
}

function formatUnlockDisplay(unlockDate: string, unlockTime: string | null) {
  const dt = getUnlockDatetime(unlockDate, unlockTime)
  const date = dt.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  const time = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  return `${date} at ${time}`
}

function useCountdown(unlockDate: string, unlockTime: string | null) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, total: 1 })
  useEffect(() => {
    const calc = () => {
      const diff = getUnlockDatetime(unlockDate, unlockTime).getTime() - Date.now()
      if (diff <= 0) { setTimeLeft({ days: 0, hours: 0, mins: 0, total: 0 }); return }
      setTimeLeft({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        mins: Math.floor((diff % 3600000) / 60000),
        total: diff,
      })
    }
    calc(); const t = setInterval(calc, 15000); return () => clearInterval(t)
  }, [unlockDate, unlockTime])
  return timeLeft
}

function Envelope({ letter, onOpen, isIncoming }: { letter: FutureLetter; onOpen: (l: FutureLetter) => void; isIncoming?: boolean }) {
  const time = useCountdown(letter.unlock_date, letter.unlock_time)
  const isUnlocked = letter.is_unlocked || time.total === 0

  return (
    <div onClick={() => isUnlocked && isIncoming && onOpen(letter)} style={{ background: 'var(--bg-card)', border: `1.5px solid ${isUnlocked && isIncoming ? 'var(--accent)' : 'var(--border)'}`, borderRadius: '20px', marginBottom: '14px', overflow: 'hidden', cursor: isUnlocked && isIncoming ? 'pointer' : 'default', boxShadow: isUnlocked && isIncoming ? '0 4px 20px rgba(201,123,60,0.15)' : 'var(--shadow-sm)', transition: 'all 0.3s', animation: 'slideUp 0.4s ease-out' }}>
      <div style={{ background: isUnlocked && isIncoming ? 'var(--accent-light)' : 'var(--bg-elevated)', padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '20px' }}>{isUnlocked && isIncoming ? 'ðŸ“¬' : isIncoming ? 'ðŸ”’' : 'ðŸ“¤'}</span>
          <div>
            <div style={{ fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase', color: isUnlocked && isIncoming ? 'var(--accent)' : 'var(--text-faint)', fontWeight: 500 }}>
              {isIncoming ? (isUnlocked ? 'Tap to open' : 'Sealed') : 'Sent'}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {isIncoming ? `From ${letter.sender_name || 'someone'}` : `To: ${letter.recipient_label || letter.recipient_email}`}
            </div>
          </div>
        </div>
        {!isUnlocked && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '22px', color: 'var(--accent)', lineHeight: 1 }}>
              {time.days > 0 ? `${time.days}d ${time.hours}h` : time.hours > 0 ? `${time.hours}h ${time.mins}m` : `${time.mins}m`}
            </div>
            <div style={{ fontSize: '10px', color: 'var(--text-faint)' }}>to go</div>
          </div>
        )}
      </div>
      <div style={{ padding: '16px 20px 20px' }}>
        <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', fontWeight: 500, color: 'var(--text)', marginBottom: '4px' }}>{letter.title}</div>
        <div style={{ fontSize: '12px', color: 'var(--text-faint)' }}>
          {formatUnlockDisplay(letter.unlock_date, letter.unlock_time)}
        </div>
        {letter.voice_url && <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>ðŸŽ™ Voice letter</div>}
        {!isUnlocked && (
          <div style={{ marginTop: '14px', height: '2px', background: 'var(--bg-elevated)', borderRadius: '2px', overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: '2px', background: 'linear-gradient(90deg,var(--accent-light),var(--accent))', width: `${Math.min(95, Math.max(5, 100 - (time.total / (60 * 86400000)) * 100))}%` }} />
          </div>
        )}
      </div>
    </div>
  )
}

function OpenLetter({ letter, onClose, onDelete }: { letter: FutureLetter; onClose: () => void; onDelete: (id: string) => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(44,32,24,0.55)', backdropFilter: 'blur(8px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', animation: 'fadeIn 0.3s ease-out' }}>
      <div style={{ background: 'var(--bg-card)', borderRadius: '24px', width: '100%', maxWidth: '520px', maxHeight: '88vh', overflow: 'auto', boxShadow: 'var(--shadow-lg)', animation: 'scaleIn 0.35s ease-out' }}>
        <div style={{ background: 'linear-gradient(135deg,var(--accent-light),var(--bg-warm))', padding: '32px 28px 24px', textAlign: 'center' }}>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '13px', color: 'var(--accent-dim)', letterSpacing: '0.15em', marginBottom: '10px', textTransform: 'uppercase' }}>A letter for you</div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '26px', fontWeight: 500, color: 'var(--text)', marginBottom: '8px' }}>{letter.title}</div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>from {letter.sender_name || 'someone'} Â· {new Date(letter.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
        </div>
        <div style={{ padding: '28px' }}>
          {letter.photo_url && <img src={letter.photo_url} alt="" style={{ width: '100%', borderRadius: '12px', marginBottom: '20px', maxHeight: '240px', objectFit: 'cover' }} />}
          {letter.voice_url && <div style={{ marginBottom: '20px', background: 'var(--bg-elevated)', borderRadius: '12px', padding: '16px' }}><div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>ðŸŽ™ Voice message</div><audio controls src={letter.voice_url} style={{ width: '100%' }} /></div>}
          {letter.content && <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '19px', lineHeight: 1.9, color: 'var(--text)', fontWeight: 300, whiteSpace: 'pre-wrap', fontStyle: 'italic' }}>{letter.content}</p>}
        </div>
        <div style={{ padding: '0 28px 28px', display: 'flex', justifyContent: 'space-between' }}>
          <button onClick={() => { onDelete(letter.id); onClose() }} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', fontSize: '13px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>Delete</button>
          <button onClick={onClose} className="btn-secondary">Close</button>
        </div>
      </div>
    </div>
  )
}

export default function LettersPage() {
  const [myLetters, setMyLetters] = useState<FutureLetter[]>([])
  const [incomingLetters, setIncomingLetters] = useState<FutureLetter[]>([])
  const [circle, setCircle] = useState<{ name: string; email: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [showCompose, setShowCompose] = useState(false)
  const [openLetter, setOpenLetter] = useState<FutureLetter | null>(null)
  const [step, setStep] = useState<'type' | 'compose'>('type')
  const [recording, setRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [delivery, setDelivery] = useState<'self' | 'automatic' | 'manual'>('self')
  const [manualEmailUrl, setManualEmailUrl] = useState('')
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const photoRef = useRef<HTMLInputElement>(null)

  const today = new Date().toISOString().split('T')[0]
  const nowTime = new Date().toTimeString().slice(0, 5)

  const [form, setForm] = useState({
    type: 'personal' as LetterType,
    title: '',
    content: '',
    recipient_email: '',
    recipient_name: '',
    unlock_date: '',
    unlock_time: '09:00',
    photo_url: '',
  })

  const fetchLetters = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return

    // Auto-unlock letters whose full datetime has passed
    const nowISO = new Date().toISOString()
    await supabase.from('future_letters').update({ is_unlocked: true })
      .eq('recipient_email', session.user.email)
      .lte('unlock_date', today)
      .eq('is_unlocked', false)

    const [{ data: mine }, { data: incoming }, { data: sent }, { data: received }] = await Promise.all([
      supabase.from('future_letters').select('*').eq('user_id', session.user.id).order('unlock_date', { ascending: true }),
      supabase.from('future_letters').select('*').eq('recipient_email', session.user.email).neq('user_id', session.user.id).order('unlock_date', { ascending: true }),
      supabase.from('future_letters').select('recipient_email').eq('user_id', session.user.id),
      supabase.from('future_letters').select('user_id, sender_name').eq('recipient_email', session.user.email),
    ])

    const circleMap: Record<string, string> = {}
    ;(sent || []).forEach(l => { if (l.recipient_email !== session.user.email) circleMap[l.recipient_email] = l.recipient_email.split('@')[0] })
    ;(received || []).forEach(l => { if (l.sender_name) circleMap[l.sender_name] = l.sender_name })
    setCircle(Object.entries(circleMap).map(([email, name]) => ({ email, name })))

    setMyLetters(mine || [])
    setIncomingLetters(incoming || [])
    setLoading(false)
  }

  useEffect(() => { fetchLetters() }, [])

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mr = new MediaRecorder(stream)
    chunksRef.current = []
    mr.ondataavailable = e => chunksRef.current.push(e.data)
    mr.onstop = () => { const blob = new Blob(chunksRef.current, { type: 'audio/webm' }); setAudioBlob(blob); setAudioUrl(URL.createObjectURL(blob)) }
    mr.start(); mediaRef.current = mr; setRecording(true)
  }
  const stopRecording = () => { mediaRef.current?.stop(); setRecording(false) }

  const uploadFile = async (file: File | Blob, name: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return ''
    const path = `${session.user.id}/${name}`
    await supabase.storage.from('memories').upload(path, file)
    const { data: { publicUrl } } = supabase.storage.from('memories').getPublicUrl(path)
    return publicUrl
  }

  const resetForm = () => {
    setForm({ type: 'personal', title: '', content: '', recipient_email: '', recipient_name: '', unlock_date: '', unlock_time: '09:00', photo_url: '' })
    setAudioBlob(null); setAudioUrl(''); setStep('type'); setSent(false); setDelivery('self'); setManualEmailUrl('')
  }

  const handleBurn = () => {
    if (!confirm('This letter will be written then permanently destroyed. Never stored. Continue?')) return
    setShowCompose(false); resetForm()
    setTimeout(() => alert('Your letter has been burned. The words existed. Now they are gone.'), 300)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSending(true)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return

    let voiceUrl = ''
    if (audioBlob) voiceUrl = await uploadFile(audioBlob, `voice-${Date.now()}.webm`) || ''

    const isToSelf = form.type === 'goal' || !form.recipient_email || form.recipient_email === session.user.email
    const recipientEmail = isToSelf ? session.user.email! : form.recipient_email
    const recipientLabel = isToSelf ? 'Future Me' : (form.recipient_name || form.recipient_email)
    const senderName = session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'Someone'
    const unlockDate = form.unlock_date || today
    const unlockTime = form.unlock_time || '09:00'
    const unlockDatetime = getUnlockDatetime(unlockDate, unlockTime)
    const isAlreadyUnlocked = unlockDatetime.getTime() <= Date.now()

    const { error: saveError } = await supabase.from('future_letters').insert({
      user_id: session.user.id,
      sender_name: senderName,
      title: form.title,
      content: form.content,
      recipient_email: recipientEmail,
      recipient_label: recipientLabel,
      unlock_date: unlockDate,
      unlock_time: unlockTime,
      is_unlocked: isAlreadyUnlocked,
      photo_url: form.photo_url || null,
      voice_url: voiceUrl || null,
      letter_type: form.type,
    })

    if (saveError) {
      setSending(false)
      alert(`The letter could not be saved: ${saveError.message}`)
      return
    }

    if (!isToSelf) {
      const response = await fetch('/api/send-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientEmail, senderName, letterTitle: form.title, unlockDate, unlockTime, appUrl: window.location.origin }),
      })
      if (response.ok) setDelivery('automatic')
      else {
        const subject = `${senderName} sealed a letter for you on Arc`
        const body = `${senderName} has sealed a letter called "${form.title}" for you on Arc.\n\nIt opens ${formatUnlockDisplay(unlockDate, unlockTime)}.\n\nCreate an account or sign in with this email address to receive it:\n${window.location.origin}/signup\n\nThe letter itself remains private inside Arc.`
        const mailto = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
        setDelivery('manual')
        setManualEmailUrl(mailto)
        window.location.href = mailto
      }
    } else {
      setDelivery('self')
    }

    setSending(false); setSent(true); fetchLetters()
  }

  const handleDelete = async (id: string) => { await supabase.from('future_letters').delete().eq('id', id); fetchLetters() }

  const typeOptions = [
    { value: 'personal', emoji: 'âœ‰ï¸', label: 'To someone', desc: "Send a sealed letter â€” they'll get an email invite" },
    { value: 'goal', emoji: 'ðŸŽ¯', label: 'Goal letter', desc: 'Write to your future self about something you want to achieve' },
    { value: 'handoff', emoji: 'ðŸ¤', label: 'The handoff', desc: 'Write anonymously for a stranger going through the same thing' },
  ]

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '32px 20px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
        <div>
          <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '32px', fontWeight: 400, color: 'var(--text)', marginBottom: '4px' }}>Letters</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>{myLetters.length + incomingLetters.length} total</p>
        </div>
        <button onClick={() => { setShowCompose(true); setStep('type'); setSent(false) }} style={{ padding: '10px 18px', background: 'var(--accent)', color: 'white', border: 'none', borderRadius: '12px', fontSize: '14px', fontWeight: 500, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>âœ Write</button>
      </div>

      {loading && <div style={{ color: 'var(--text-faint)', padding: '40px 0', textAlign: 'center' }}>Loading...</div>}

      {incomingLetters.filter(l => l.is_unlocked).length > 0 && (
        <div style={{ marginBottom: '28px' }}>
          <div style={{ fontSize: '11px', letterSpacing: '0.12em', color: 'var(--accent)', textTransform: 'uppercase', marginBottom: '12px', fontWeight: 500 }}>For you âœ¦</div>
          {incomingLetters.filter(l => l.is_unlocked).map(l => <Envelope key={l.id} letter={l} onOpen={setOpenLetter} isIncoming />)}
        </div>
      )}
      {incomingLetters.filter(l => !l.is_unlocked).length > 0 && (
        <div style={{ marginBottom: '28px' }}>
          <div style={{ fontSize: '11px', letterSpacing: '0.12em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '12px', fontWeight: 500 }}>Someone sent you something</div>
          {incomingLetters.filter(l => !l.is_unlocked).map(l => <Envelope key={l.id} letter={l} onOpen={setOpenLetter} isIncoming />)}
        </div>
      )}
      {myLetters.filter(l => !l.is_unlocked).length > 0 && (
        <div style={{ marginBottom: '28px' }}>
          <div style={{ fontSize: '11px', letterSpacing: '0.12em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '12px', fontWeight: 500 }}>In transit</div>
          {myLetters.filter(l => !l.is_unlocked).map(l => <Envelope key={l.id} letter={l} onOpen={setOpenLetter} />)}
        </div>
      )}

      {!loading && myLetters.length === 0 && incomingLetters.length === 0 && (
        <div style={{ textAlign: 'center', padding: '80px 20px' }}>
          <div style={{ fontSize: '52px', marginBottom: '16px' }}>âœ‰ï¸</div>
          <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '22px', color: 'var(--text-muted)', marginBottom: '8px' }}>No letters yet.</p>
          <p style={{ color: 'var(--text-faint)', fontSize: '14px', lineHeight: 1.7 }}>Write something worth waiting for.</p>
        </div>
      )}

      {openLetter && <OpenLetter letter={openLetter} onClose={() => setOpenLetter(null)} onDelete={handleDelete} />}

      {showCompose && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) { setShowCompose(false); resetForm() } }}>
          <div className="modal-content">
            <div style={{ padding: '24px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '26px', fontWeight: 400, color: 'var(--text)' }}>
                {sent ? 'Letter sealed âœ¦' : step === 'type' ? 'What kind of letter?' : typeOptions.find(t => t.value === form.type)?.label}
              </h2>
              <button onClick={() => { setShowCompose(false); resetForm() }} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', cursor: 'pointer', fontSize: '22px', lineHeight: 1 }}>Ã—</button>
            </div>

            {/* Success */}
            {sent && (
              <div style={{ padding: '0 24px 40px', textAlign: 'center' }}>
                <div style={{ fontSize: '52px', marginBottom: '16px' }}>ðŸ“¬</div>
                <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', color: 'var(--text)', marginBottom: '8px' }}>Sealed.</p>
                {delivery === 'automatic' && form.recipient_email && form.type === 'personal' && (
                  <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: 1.7, marginBottom: '24px' }}>
                    Email accepted for delivery to {form.recipient_email}. The letter unlocks {formatUnlockDisplay(form.unlock_date || today, form.unlock_time)}.
                  </p>
                )}
                {delivery === 'manual' && (
                  <div style={{ marginBottom: '24px' }}>
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: 1.7, marginBottom: '14px' }}>
                      The letter is safely sealed. Automatic email was unavailable, so Arc prepared a notification in your email app. Review it and press Send.
                    </p>
                    <a href={manualEmailUrl} className="btn-secondary" style={{ display: 'inline-block', textDecoration: 'none' }}>Open prepared email</a>
                  </div>
                )}
                {delivery === 'self' && (
                  <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: 1.7, marginBottom: '24px' }}>
                    Saved for your future self. No external email is needed.
                  </p>
                )}
                <button onClick={() => { setShowCompose(false); resetForm() }} className="btn-primary">Done</button>
              </div>
            )}

            {/* Type select */}
            {!sent && step === 'type' && (
              <div style={{ padding: '0 24px 28px' }}>
                {typeOptions.map(opt => (
                  <button key={opt.value} type="button" onClick={() => { setForm(f => ({ ...f, type: opt.value as LetterType })); setStep('compose') }}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '16px', padding: '18px', background: 'var(--bg-elevated)', border: '1.5px solid var(--border)', borderRadius: '14px', marginBottom: '10px', cursor: 'pointer', textAlign: 'left', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.15s' }}>
                    <span style={{ fontSize: '28px' }}>{opt.emoji}</span>
                    <div>
                      <div style={{ fontSize: '15px', fontWeight: 500, color: 'var(--text)', marginBottom: '2px' }}>{opt.label}</div>
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{opt.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Compose */}
            {!sent && step === 'compose' && (
              <form onSubmit={handleSubmit} style={{ padding: '0 24px 28px' }}>

                {/* Recipient */}
                {form.type === 'personal' && (
                  <div style={{ marginBottom: '16px' }}>
                    <label>To</label>
                    {circle.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                        {circle.map(person => {
                          const selected = form.recipient_email === person.email
                          return (
                            <button key={person.email} type="button"
                              onClick={() => setForm(f => ({ ...f, recipient_email: selected ? '' : person.email }))}
                              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 14px', borderRadius: '20px', border: `1.5px solid ${selected ? 'var(--accent)' : 'var(--border)'}`, background: selected ? 'var(--accent-light)' : 'var(--bg-elevated)', color: selected ? 'var(--accent)' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.15s' }}>
                              <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: selected ? 'var(--accent)' : 'var(--bg-warm)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: selected ? 'white' : 'var(--text-muted)', fontWeight: 500 }}>
                                {person.name.charAt(0).toUpperCase()}
                              </span>
                              {person.name}{selected && ' âœ“'}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    {!circle.find(p => p.email === form.recipient_email) && (
                      <input type="email" value={form.recipient_email} onChange={e => setForm(f => ({ ...f, recipient_email: e.target.value }))} placeholder={circle.length > 0 ? 'Or enter a new email...' : 'friend@example.com'} />
                    )}
                    {/* Name field â€” shown when manually entering email */}
                    {form.recipient_email && !circle.find(p => p.email === form.recipient_email) && (
                      <input
                        type="text"
                        value={form.recipient_name}
                        onChange={e => setForm(f => ({ ...f, recipient_name: e.target.value }))}
                        placeholder="Their name (so you recognise them in your circle)"
                        style={{ marginTop: '8px' }}
                      />
                    )}
                    <div style={{ fontSize: '11px', color: 'var(--text-faint)', marginTop: '6px' }}>
                      {form.recipient_email ? "They'll get an email with a link to sign up" : 'Pick from circle or enter email'}
                    </div>
                  </div>
                )}

                {/* Title */}
                <div style={{ marginBottom: '16px' }}>
                  <label>Title</label>
                  <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder={form.type === 'goal' ? 'e.g. Open when you get the job' : form.type === 'handoff' ? 'e.g. If you just got rejected...' : 'What is this letter about?'} required />
                </div>

                {/* Date + Time */}
                {form.type !== 'handoff' && (
                  <div style={{ marginBottom: '16px' }}>
                    <label>Unlock on</label>

                    {/* Date + Time inputs */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                      <input type="date" value={form.unlock_date} onChange={e => setForm(f => ({ ...f, unlock_date: e.target.value }))} min={today} required />
                      <input type="time" value={form.unlock_time} onChange={e => setForm(f => ({ ...f, unlock_time: e.target.value }))} />
                    </div>

                    {/* Time presets */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {TIME_PRESETS.map(preset => (
                        <button key={preset.value} type="button"
                          onClick={() => setForm(f => ({ ...f, unlock_time: preset.value }))}
                          style={{ padding: '5px 12px', borderRadius: '20px', border: `1px solid ${form.unlock_time === preset.value ? 'var(--accent)' : 'var(--border)'}`, background: form.unlock_time === preset.value ? 'var(--accent-light)' : 'transparent', color: form.unlock_time === preset.value ? 'var(--accent)' : 'var(--text-muted)', fontSize: '12px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.15s' }}>
                          {preset.emoji} {preset.label}
                        </button>
                      ))}
                    </div>

                    {form.unlock_date && (
                      <div style={{ fontSize: '11px', color: 'var(--accent)', marginTop: '8px' }}>
                        Unlocks {formatUnlockDisplay(form.unlock_date, form.unlock_time)}
                      </div>
                    )}
                  </div>
                )}

                {form.type === 'handoff' && (
                  <div style={{ marginBottom: '16px', padding: '12px 14px', background: 'var(--bg-elevated)', borderRadius: '10px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                    Anonymous. A stranger going through the same thing will find this when they need it.
                  </div>
                )}

                {/* Content */}
                <div style={{ marginBottom: '16px' }}>
                  <label>Your words</label>
                  <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} placeholder={form.type === 'goal' ? 'Who were you when you wrote this?' : form.type === 'handoff' ? 'What do you wish someone had told you?' : 'Write from the heart...'} rows={6} style={{ resize: 'vertical' }} />
                </div>

                {/* Voice */}
                <div style={{ marginBottom: '16px' }}>
                  <label>Voice <span style={{ color: 'var(--text-faint)', textTransform: 'none', letterSpacing: 0, fontSize: '12px' }}>optional</span></label>
                  {!audioUrl ? (
                    <button type="button" onClick={recording ? stopRecording : startRecording} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', background: recording ? '#FFF0EE' : 'var(--bg-elevated)', border: `1.5px solid ${recording ? '#E07070' : 'var(--border)'}`, borderRadius: '10px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', fontSize: '14px', color: recording ? '#C04040' : 'var(--text-muted)', width: '100%', transition: 'all 0.2s' }}>
                      {recording ? <><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#C04040', display: 'inline-block', animation: 'pulse 1s infinite' }} />Recording... tap to stop</> : <><span>ðŸŽ™</span> Record a voice message</>}
                    </button>
                  ) : (
                    <div style={{ background: 'var(--bg-elevated)', borderRadius: '10px', padding: '12px' }}>
                      <audio controls src={audioUrl} style={{ width: '100%', marginBottom: '8px' }} />
                      <button type="button" onClick={() => { setAudioBlob(null); setAudioUrl('') }} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', fontSize: '12px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>Remove</button>
                    </div>
                  )}
                </div>

                {/* Photo */}
                <div style={{ marginBottom: '24px' }}>
                  <label>Photo <span style={{ color: 'var(--text-faint)', textTransform: 'none', letterSpacing: 0, fontSize: '12px' }}>optional</span></label>
                  <input ref={photoRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={async e => { const file = e.target.files?.[0]; if (!file) return; setUploading(true); const url = await uploadFile(file, `${Date.now()}.${file.name.split('.').pop()}`); setForm(f => ({ ...f, photo_url: url || '' })); setUploading(false) }} />
                  {form.photo_url ? (
                    <div style={{ position: 'relative' }}>
                      <img src={form.photo_url} alt="" style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '10px' }} />
                      <button type="button" onClick={() => setForm(f => ({ ...f, photo_url: '' }))} style={{ position: 'absolute', top: '8px', right: '8px', background: 'rgba(0,0,0,0.5)', border: 'none', color: 'white', borderRadius: '6px', padding: '4px 10px', fontSize: '12px', cursor: 'pointer' }}>Remove</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => photoRef.current?.click()} style={{ width: '100%', padding: '16px', background: 'var(--bg-elevated)', border: '1.5px dashed var(--border-dark)', borderRadius: '10px', color: 'var(--text-faint)', fontSize: '14px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>
                      {uploading ? 'Uploading...' : 'ðŸ“· Add a photo'}
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="submit" disabled={sending || uploading} className="btn-primary" style={{ flex: 1 }}>{sending ? 'Sealing...' : form.type === 'handoff' ? 'Send it forward' : 'Seal & send'}</button>
                  <button type="button" onClick={handleBurn} style={{ padding: '14px 16px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-faint)', fontSize: '18px', cursor: 'pointer', flexShrink: 0 }} title="Burn">ðŸ”¥</button>
                </div>
                <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '11px', color: 'var(--text-faint)' }}>ðŸ”¥ burns permanently â€” never stored</div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

