'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Circle } from '@/lib/arc'

export default function CirclePage() {
  const [circles, setCircles] = useState<Circle[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [circleName, setCircleName] = useState('')
  const [member, setMember] = useState({ name: '', email: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [currentUserId, setCurrentUserId] = useState('')

  const load = async () => {
    const { data: auth } = await supabase.auth.getUser()
    setCurrentUserId(auth.user?.id || '')
    const { data, error: loadError } = await supabase.from('circles').select('*, circle_members(*)').order('created_at')
    if (loadError) setError(loadError.message)
    setCircles((data || []) as Circle[])
    if (!selectedId && data?.[0]) setSelectedId(data[0].id)
  }
  useEffect(() => { load() }, [])

  const createCircle = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    const { data: circleId, error: circleError } = await supabase.rpc('create_circle', { p_name: circleName.trim() })
    if (circleError || !circleId) { setError(circleError?.message || 'Could not create the circle.'); setBusy(false); return }
    setCircleName(''); setSelectedId(circleId); await load(); setBusy(false)
  }

  const addMember = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    const { error: addError } = await supabase.rpc('invite_circle_member', { p_circle_id: selectedId, p_name: member.name.trim(), p_email: member.email.trim().toLowerCase() })
    if (addError) setError(addError.code === '23505' ? 'That person is already in this circle.' : addError.message)
    else {
      const { data: session } = await supabase.auth.getSession()
      const response = await fetch('/api/send-circle-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.session?.access_token}` },
        body: JSON.stringify({ circleId: selectedId, recipientEmail: member.email.trim().toLowerCase() }),
      })
      setError(response.ok ? 'Invitation email sent.' : 'Person added, but the invitation email could not be sent. Try again after email setup is complete.')
      setMember({ name: '', email: '' }); await load()
    }
    setBusy(false)
  }

  const removeMember = async (id: string) => {
    const { error: removeError } = await supabase.from('circle_members').delete().eq('id', id)
    if (removeError) setError(removeError.message)
    else await load()
  }

  const selected = circles.find(circle => circle.id === selectedId)

  return <main className="page narrow">
    <p className="eyebrow">Close circles</p>
    <h1 className="display">Together, at 7.</h1>
    <p className="lede">Create separate circles for Family, Friends, or anyone else. Completed months reveal together on the 7th at 7:00 PM India time.</p>

    <div className="section-head"><h2>Create a circle</h2></div>
    <form onSubmit={createCircle} className="inline-form">
      <div className="field"><label htmlFor="circle-name">Circle name</label><input id="circle-name" value={circleName} onChange={event => setCircleName(event.target.value)} placeholder="Family" maxLength={60} required /></div>
      <button className="button" disabled={busy}>Create</button>
    </form>

    {error && <div className="error" role="alert">{error}</div>}
    <div className="section-head"><h2>Your circles</h2></div>
    {circles.length === 0 ? <div className="empty">Create Family or Friends to begin.</div> : <>
      <div className="circle-tabs" role="tablist">{circles.map(circle => <button role="tab" aria-selected={circle.id === selectedId} className={circle.id === selectedId ? 'active' : ''} onClick={() => setSelectedId(circle.id)} key={circle.id}>{circle.name}</button>)}</div>
      {selected && <section className="circle-card">
        <p className="eyebrow">{selected.circle_members?.length || 0} people | India time</p>
        <h2>{selected.name}</h2>
        {(selected.circle_members || []).map(person => <div className="check-row" key={person.id}>
          <div style={{ flex: 1 }}><strong>{person.name}</strong><br /><span className="lede">{person.email} | {person.status}</span></div>
          {person.role !== 'owner' && selected.owner_id === currentUserId && <button className="signout" onClick={() => removeMember(person.id)}>Remove</button>}
        </div>)}
        <form onSubmit={addMember} className="member-form">
          <div className="field"><label htmlFor="member-name">Name</label><input id="member-name" value={member.name} onChange={event => setMember({ ...member, name: event.target.value })} required /></div>
          <div className="field"><label htmlFor="member-email">Email</label><input id="member-email" type="email" value={member.email} onChange={event => setMember({ ...member, email: event.target.value })} required /></div>
          <button className="button secondary" disabled={busy}>Invite to {selected.name}</button>
        </form>
      </section>}
    </>}
  </main>
}

