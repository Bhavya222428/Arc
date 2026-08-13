'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { MOMENTS_PER_MONTH, monthKey, monthLabel, type MonthlyArc } from '@/lib/arc'

export default function HomePage() {
  const [arcs, setArcs] = useState<MonthlyArc[]>([])
  const [loading, setLoading] = useState(true)
  const current = monthKey()

  useEffect(() => {
    ;(async () => {
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) return
      const { data } = await supabase.from('monthly_arcs').select('*, arc_moments(*)').eq('status', 'published').order('month_start', { ascending: false }).limit(8)
      const hydrated = await Promise.all((data || []).map(async arc => {
        const moments = [...(arc.arc_moments || [])].sort((a, b) => a.position - b.position)
        const signed = await Promise.all(moments.slice(0, 5).map(moment => supabase.storage.from('at7-moments').createSignedUrl(moment.storage_path, 3600)))
        moments.forEach((moment, index) => { if (signed[index]) moment.signedUrl = signed[index].data?.signedUrl })
        return { ...arc, moments }
      }))
      setArcs(hydrated); setLoading(false)
    })()
  }, [])

  const currentArc = arcs.find(arc => arc.month_start === current)
  const recent = arcs.filter(arc => arc.month_start !== current)

  return <main className="page">
    <p className="eyebrow">At 7</p>
    <h1 className="display">Seven moments. One month.</h1>
    <section className="month-hero">
      <div><div className="count">{currentArc ? MOMENTS_PER_MONTH : 0} / {MOMENTS_PER_MONTH} selected</div><div className="month">{monthLabel(current, false)}</div></div>
      {currentArc
        ? <Link className="button" href={`/story/${currentArc.id}`}>Open {monthLabel(current, false)}</Link>
        : <Link className="button" href="/create">Choose August or July</Link>}
    </section>

    <div className="section-head"><h2>Recent</h2><Link href="/story" className="nav-link">All months</Link></div>
    {loading ? <div className="empty">Loading...</div> : recent.length === 0 ? <div className="empty">Your completed months will appear here.</div> : <div className="arc-list">
      {recent.map(arc => <Link className="arc-card" href={`/story/${arc.id}`} key={arc.id}>
        <div className="arc-card-head"><span>{monthLabel(arc.month_start)}</span><span>7 moments</span></div>
        <div className="mosaic">{arc.moments?.slice(0, 5).map(moment => moment.signedUrl && <img key={moment.id} src={moment.signedUrl} alt="" />)}</div>
      </Link>)}
    </div>}
  </main>
}

