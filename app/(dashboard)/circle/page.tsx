'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Tab = 'circle' | 'pacts' | 'handoffs'
type Pact = { id: string; creator_id: string; partner_email: string; title: string; description: string | null; due_date: string | null; created_at: string }
type Handoff = { id: string; title: string; content: string; topic: string; is_claimed: boolean; created_at: string; user_id: string }
type CirclePerson = { name: string; email: string; lettersExchanged: number }

const TOPICS = ['Career change', 'Heartbreak', 'Feeling lost', 'First job', 'Moving cities', 'Family pressure', 'Burnout', 'Starting over']

const initials = (name: string) => name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)

export default function CirclePage() {
  const [tab, setTab] = useState<Tab>('circle')
  const [circle, setCircle] = useState<CirclePerson[]>([])
  const [circleUserIds, setCircleUserIds] = useState<string[]>([])
  const [pacts, setPacts] = useState<Pact[]>([])
  const [handoffs, setHandoffs] = useState<Handoff[]>([])
  const [availableHandoffs, setAvailableHandoffs] = useState<Handoff[]>([])
  const [selectedTopic, setSelectedTopic] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [showPactModal, setShowPactModal] = useState(false)
  const [showHandoffModal, setShowHandoffModal] = useState(false)
  const [showHandoffRead, setShowHandoffRead] = useState<Handoff | null>(null)
  const [pactForm, setPactForm] = useState({ partner_email: '', title: '', description: '', due_date: '' })
  const [handoffForm, setHandoffForm] = useState({ title: '', content: '', topic: '' })
  const [saving, setSaving] = useState(false)

  const fetchData = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return

    // Build circle from letter exchanges
    const [{ data: sent }, { data: received }, { data: p }, { data: h }, { data: av }] = await Promise.all([
      supabase.from('future_letters').select('recipient_email, sender_name').eq('user_id', session.user.id),
      supabase.from('future_letters').select('user_id, sender_name, recipient_email').eq('recipient_email', session.user.email),
      supabase.from('pacts').select('*').eq('creator_id', session.user.id).order('created_at', { ascending: false }),
      supabase.from('handoffs').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }),
      supabase.from('handoffs').select('*').neq('user_id', session.user.id).eq('is_claimed', false).order('created_at', { ascending: false }).limit(10),
    ])

    // Build circle map
    const circleMap: Record<string, { name: string; count: number }> = {}
    ;(sent || []).forEach(l => {
      if (l.recipient_email !== session.user.email) {
        if (!circleMap[l.recipient_email]) circleMap[l.recipient_email] = { name: l.recipient_email.split('@')[0], count: 0 }
        circleMap[l.recipient_email].count++
      }
    })
    ;(received || []).forEach(l => {
      if (l.sender_name && l.recipient_email !== session.user.email) {
        const key = l.sender_name
        if (!circleMap[key]) circleMap[key] = { name: l.sender_name, count: 0 }
        circleMap[key].count++
      }
    })

    const circleList: CirclePerson[] = Object.entries(circleMap).map(([email, v]) => ({ email, name: v.name, lettersExchanged: v.count }))

    // Store circle user IDs for handoff highlighting
    const circleIds = Array.from(new Set((received || []).map(l => l.user_id))).filter(id => id !== session.user.id)
    setCircleUserIds(circleIds)
    setCircle(circleList)
    setPacts(p || [])
    setHandoffs(h || [])
    setAvailableHandoffs(av || [])
    setLoading(false)
  }

  useEffect(() => { fetchData() }, [])

  const savePact = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return

    await supabase.from('pacts').insert({
      creator_id: session.user.id,
      partner_email: pactForm.partner_email,
      title: pactForm.title,
      description: pactForm.description || null,
      due_date: pactForm.due_date || null,
    })

    const senderName = session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'Someone'
    await fetch('/api/send-pact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        partnerEmail: pactForm.partner_email,
        creatorName: senderName,
        pactTitle: pactForm.title,
        pactDescription: pactForm.description,
        dueDate: pactForm.due_date,
        appUrl: window.location.origin,
      }),
    })

    setPactForm({ partner_email: '', title: '', description: '', due_date: '' })
    setShowPactModal(false); setSaving(false); fetchData()
  }

  const saveHandoff = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    await supabase.from('handoffs').insert({ user_id: session.user.id, title: handoffForm.title, content: handoffForm.content, topic: handoffForm.topic, is_claimed: false })
    setHandoffForm({ title: '', content: '', topic: '' })
    setShowHandoffModal(false); setSaving(false); fetchData()
  }

  const claimHandoff = async (h: Handoff) => {
    setShowHandoffRead(h)
    await supabase.from('handoffs').update({ is_claimed: true }).eq('id', h.id)
  }

  const deletePact = async (id: string) => {
    if (!confirm('Delete this pact?')) return
    await supabase.from('pacts').delete().eq('id', id); fetchData()
  }

  const formatDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

  const daysUntil = (d: string) => {
    const diff = Math.ceil((new Date(d + 'T00:00:00').getTime() - Date.now()) / 86400000)
    if (diff < 0) return 'Past due'
    if (diff === 0) return 'Today'
    if (diff < 30) return `${diff} days`
    return `${Math.floor(diff / 30)} months`
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: 'circle', label: 'âœ¦ Circle' },
    { value: 'pacts', label: 'ðŸ¤ Pacts' },
    { value: 'handoffs', label: 'âœ‰ Handoffs' },
  ]

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '32px 20px 20px' }}>
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '32px', fontWeight: 400, color: 'var(--text)', marginBottom: '4px' }}>Circle</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>People, pacts, and letters from strangers</p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', background: 'var(--bg-elevated)', borderRadius: '14px', padding: '4px', marginBottom: '24px' }}>
        {tabs.map(t => (
          <button key={t.value} onClick={() => setTab(t.value)} style={{ flex: 1, padding: '10px 8px', borderRadius: '10px', border: 'none', background: tab === t.value ? 'var(--bg-card)' : 'transparent', color: tab === t.value ? 'var(--accent)' : 'var(--text-muted)', fontSize: '13px', fontWeight: tab === t.value ? 500 : 300, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', boxShadow: tab === t.value ? 'var(--shadow-sm)' : 'none', transition: 'all 0.15s' }}>
            {t.label}
          </button>
        ))}
      </div>

      {loading && <div style={{ color: 'var(--text-faint)', padding: '40px 0', textAlign: 'center' }}>Loading...</div>}

      {/* CIRCLE */}
      {tab === 'circle' && !loading && (
        <>
          {circle.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-card)', borderRadius: '20px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '40px', marginBottom: '14px' }}>âœ¦</div>
              <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', color: 'var(--text-muted)', marginBottom: '8px' }}>Your circle is empty.</p>
              <p style={{ color: 'var(--text-faint)', fontSize: '13px', lineHeight: 1.7 }}>Send letters to people â€” they automatically join your circle when they sign up.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {circle.map((person, i) => (
                <div key={person.email} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px', boxShadow: 'var(--shadow-sm)', animation: `slideUp 0.3s ease-out ${i * 0.05}s both` }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-light)', border: '1px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Cormorant Garamond, serif', fontSize: '16px', color: 'var(--accent)', flexShrink: 0 }}>
                    {initials(person.name)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '18px', color: 'var(--text)', fontWeight: 500 }}>{person.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-faint)' }}>{person.lettersExchanged} letter{person.lettersExchanged !== 1 ? 's' : ''} exchanged</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* PACTS */}
      {tab === 'pacts' && !loading && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{pacts.length} pact{pacts.length !== 1 ? 's' : ''}</div>
            <button onClick={() => setShowPactModal(true)} style={{ padding: '8px 16px', background: 'var(--accent)', color: 'white', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: 500, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>New pact</button>
          </div>

          {pacts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-card)', borderRadius: '20px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '40px', marginBottom: '14px' }}>ðŸ¤</div>
              <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', color: 'var(--text-muted)', marginBottom: '6px' }}>No pacts yet.</p>
              <p style={{ color: 'var(--text-faint)', fontSize: '13px', lineHeight: 1.7 }}>A pact is a promise between two people â€” held by Arc until the time comes.</p>
            </div>
          ) : pacts.map((pact, i) => (
            <div key={pact.id} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '18px', padding: '20px 22px', marginBottom: '12px', boxShadow: 'var(--shadow-sm)', animation: `slideUp 0.3s ease-out ${i * 0.05}s both` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-faint)', marginBottom: '6px' }}>with {pact.partner_email}</div>
                  <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', fontWeight: 500, color: 'var(--text)', marginBottom: pact.description ? '8px' : '0' }}>{pact.title}</div>
                  {pact.description && <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>{pact.description}</p>}
                  {pact.due_date && (
                    <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-faint)' }}>{formatDate(pact.due_date)}</span>
                      <span style={{ fontSize: '11px', padding: '2px 8px', background: 'var(--accent-light)', color: 'var(--accent)', borderRadius: '10px', fontWeight: 500 }}>{daysUntil(pact.due_date)}</span>
                    </div>
                  )}
                </div>
                <button onClick={() => deletePact(pact.id)} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', fontSize: '18px', cursor: 'pointer', marginLeft: '12px' }}>Ã—</button>
              </div>
            </div>
          ))}
        </>
      )}

      {/* HANDOFFS */}
      {tab === 'handoffs' && !loading && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>From people who've been there</div>
            <button onClick={() => setShowHandoffModal(true)} style={{ padding: '8px 16px', background: 'var(--accent)', color: 'white', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: 500, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>Write one</button>
          </div>

          {/* Topic filter */}
          <div style={{ marginBottom: '20px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>What are you going through?</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button onClick={() => setSelectedTopic('')}
                style={{ padding: '6px 14px', borderRadius: '20px', border: `1.5px solid ${!selectedTopic ? 'var(--accent)' : 'var(--border)'}`, background: !selectedTopic ? 'var(--accent-light)' : 'transparent', color: !selectedTopic ? 'var(--accent)' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.15s' }}>
                All
              </button>
              {TOPICS.map(t => (
                <button key={t} onClick={() => setSelectedTopic(t === selectedTopic ? '' : t)}
                  style={{ padding: '6px 14px', borderRadius: '20px', border: `1.5px solid ${selectedTopic === t ? 'var(--accent)' : 'var(--border)'}`, background: selectedTopic === t ? 'var(--accent-light)' : 'transparent', color: selectedTopic === t ? 'var(--accent)' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.15s' }}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Handoffs list */}
          {(() => {
            const filtered = selectedTopic ? availableHandoffs.filter(h => h.topic === selectedTopic) : availableHandoffs
            if (filtered.length === 0) return (
              <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-card)', borderRadius: '20px', border: '1px dashed var(--border-dark)' }}>
                <div style={{ fontSize: '40px', marginBottom: '14px' }}>ðŸ“­</div>
                <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  {selectedTopic ? `No handoffs about "${selectedTopic}" yet.` : 'No handoffs yet.'}
                </p>
                <p style={{ color: 'var(--text-faint)', fontSize: '13px', lineHeight: 1.7 }}>Be the first. Write something for a stranger who needs it.</p>
              </div>
            )
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {filtered.map((h, i) => {
                  const isFromCircle = circleUserIds.includes(h.user_id)
                  return (
                    <div key={h.id}
                      style={{ background: 'var(--bg-card)', border: `1.5px solid ${isFromCircle ? 'var(--accent-light)' : 'var(--border)'}`, borderRadius: '18px', padding: '20px 22px', cursor: 'pointer', transition: 'all 0.2s', boxShadow: isFromCircle ? '0 2px 12px rgba(201,123,60,0.1)' : 'var(--shadow-sm)', animation: `slideUp 0.3s ease-out ${i * 0.05}s both`, position: 'relative', overflow: 'hidden' }}
                      onClick={() => claimHandoff(h)}>
                      {isFromCircle && (
                        <div style={{ position: 'absolute', top: '12px', right: '14px', fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--accent)', fontWeight: 500, background: 'var(--accent-light)', padding: '3px 8px', borderRadius: '10px' }}>
                          Your circle
                        </div>
                      )}
                      <div style={{ fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-faint)', marginBottom: '8px', fontWeight: 500 }}>{h.topic}</div>
                      <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '19px', color: 'var(--text)', marginBottom: '8px', paddingRight: isFromCircle ? '80px' : '0' }}>{h.title}</div>
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        {isFromCircle ? 'From someone in your circle Â· tap to read' : "From someone who's been there Â· tap to read"}
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          })()}

          {handoffs.length > 0 && (
            <div style={{ marginTop: '32px' }}>
              <div style={{ fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '12px', fontWeight: 500 }}>Your handoffs</div>
              {handoffs.map(h => (
                <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', background: 'var(--bg-elevated)', borderRadius: '12px', marginBottom: '8px' }}>
                  <div>
                    <div style={{ fontSize: '14px', color: 'var(--text)' }}>{h.title}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-faint)', marginTop: '2px' }}>{h.topic} Â· {h.is_claimed ? 'Claimed âœ“' : 'Waiting'}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Read handoff */}
      {showHandoffRead && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(44,32,24,0.5)', backdropFilter: 'blur(8px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', animation: 'fadeIn 0.3s ease-out' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: '24px', width: '100%', maxWidth: '500px', maxHeight: '80vh', overflow: 'auto', boxShadow: 'var(--shadow-lg)', animation: 'scaleIn 0.3s ease-out' }}>
            <div style={{ background: 'var(--bg-elevated)', padding: '24px 28px', borderRadius: '24px 24px 0 0' }}>
              <div style={{ fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>A handoff Â· {showHandoffRead.topic}</div>
              <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '24px', color: 'var(--text)' }}>{showHandoffRead.title}</div>
            </div>
            <div style={{ padding: '24px 28px' }}>
              <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '18px', lineHeight: 1.9, color: 'var(--text)', whiteSpace: 'pre-wrap', fontStyle: 'italic', fontWeight: 300 }}>{showHandoffRead.content}</p>
            </div>
            <div style={{ padding: '0 28px 28px', textAlign: 'right' }}>
              <button onClick={() => setShowHandoffRead(null)} className="btn-secondary">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Pact modal */}
      {showPactModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowPactModal(false) }}>
          <div className="modal-content">
            <div style={{ padding: '24px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '26px', fontWeight: 400, color: 'var(--text)' }}>New pact</h2>
              <button onClick={() => setShowPactModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', cursor: 'pointer', fontSize: '22px' }}>Ã—</button>
            </div>
            <form onSubmit={savePact} style={{ padding: '0 24px 28px' }}>
              <div style={{ marginBottom: '16px', padding: '14px', background: 'var(--bg-elevated)', borderRadius: '12px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.7 }}>
                A promise between two people. They'll get an email about it.
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label>Their email</label>
                <input type="email" value={pactForm.partner_email} onChange={e => setPactForm(f => ({ ...f, partner_email: e.target.value }))} placeholder="friend@example.com" required />
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label>The pact</label>
                <input value={pactForm.title} onChange={e => setPactForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. We will check in no matter where life takes us" required />
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label>Details <span style={{ color: 'var(--text-faint)', textTransform: 'none', fontSize: '12px', letterSpacing: 0 }}>optional</span></label>
                <textarea value={pactForm.description} onChange={e => setPactForm(f => ({ ...f, description: e.target.value }))} placeholder="What does this pact mean?" rows={3} style={{ resize: 'vertical' }} />
              </div>
              <div style={{ marginBottom: '24px' }}>
                <label>Due date <span style={{ color: 'var(--text-faint)', textTransform: 'none', fontSize: '12px', letterSpacing: 0 }}>optional</span></label>
                <input type="date" value={pactForm.due_date} onChange={e => setPactForm(f => ({ ...f, due_date: e.target.value }))} />
              </div>
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Sealing...' : 'Seal the pact'}</button>
            </form>
          </div>
        </div>
      )}

      {/* Handoff modal */}
      {showHandoffModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowHandoffModal(false) }}>
          <div className="modal-content">
            <div style={{ padding: '24px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '26px', fontWeight: 400, color: 'var(--text)' }}>Write a handoff</h2>
              <button onClick={() => setShowHandoffModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', cursor: 'pointer', fontSize: '22px' }}>Ã—</button>
            </div>
            <form onSubmit={saveHandoff} style={{ padding: '0 24px 28px' }}>
              <div style={{ marginBottom: '16px', padding: '14px', background: 'var(--bg-elevated)', borderRadius: '12px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.7 }}>
                Anonymous. Write what you wish someone had told you.
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label>Topic</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {TOPICS.map(t => (
                    <button key={t} type="button" onClick={() => setHandoffForm(f => ({ ...f, topic: t === f.topic ? '' : t }))}
                      style={{ padding: '6px 14px', borderRadius: '20px', border: `1.5px solid ${handoffForm.topic === t ? 'var(--accent)' : 'var(--border)'}`, background: handoffForm.topic === t ? 'var(--accent-light)' : 'transparent', color: handoffForm.topic === t ? 'var(--accent)' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.15s' }}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label>Title</label>
                <input value={handoffForm.title} onChange={e => setHandoffForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. If you just got rejected from your dream job..." required />
              </div>
              <div style={{ marginBottom: '24px' }}>
                <label>Your words</label>
                <textarea value={handoffForm.content} onChange={e => setHandoffForm(f => ({ ...f, content: e.target.value }))} placeholder="Write from experience. What do you know now that you wish you knew then?" rows={7} style={{ resize: 'vertical' }} required />
              </div>
              <button type="submit" disabled={saving || !handoffForm.topic} className="btn-primary">{saving ? 'Sending...' : 'Send it forward'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

