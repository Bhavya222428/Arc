'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { monthLabel, type MonthlyArc } from '@/lib/arc'

const MONTHS = Array.from({ length: 12 }, (_, index) => new Date(2020, index, 1).toLocaleDateString('en-US', { month: 'short' }).toUpperCase())

export default function StoryPage() {
  const [arcs, setArcs] = useState<MonthlyArc[]>([])
  useEffect(() => { ;(async () => {
    const { data } = await supabase.from('monthly_arcs').select('*, arc_moments(*)').eq('status', 'published').order('month_start', { ascending: false })
    const result = await Promise.all((data || []).map(async arc => {
      const first = [...(arc.arc_moments || [])].sort((a, b) => a.position - b.position)[0]
      const signed = first ? await supabase.storage.from('at7-moments').createSignedUrl(first.storage_path, 3600) : null
      return { ...arc, moments: first ? [{ ...first, signedUrl: signed?.data?.signedUrl }] : [] }
    }))
    setArcs(result)
  })() }, [])

  const years = useMemo(() => {
    const found = new Set(arcs.map(arc => Number(arc.month_start.slice(0, 4))))
    found.add(new Date().getFullYear())
    return Array.from(found).sort((a, b) => b - a)
  }, [arcs])

  return <main className="page">
    <p className="eyebrow">Your months</p>
    <h1 className="display">Kept for six months.</h1>
    {years.map(year => <section className="story-year" key={year}>
      <div className="year-label">{year}</div>
      <div className="month-index">{MONTHS.map((name, index) => {
        const key = `${year}-${String(index + 1).padStart(2, '0')}-01`
        const arc = arcs.find(item => item.month_start === key)
        return arc ? <Link className="month-tile" href={`/story/${arc.id}`} key={key}><span>{name}</span>{arc.moments?.[0]?.signedUrl && <img src={arc.moments[0].signedUrl} alt="" />}<span>7</span></Link>
          : <div className="month-tile empty-month" key={key}><span>{name}</span><span>-</span></div>
      })}</div>
    </section>)}
    {arcs.length === 0 && <div className="empty">Complete a month and it will appear here.</div>}
  </main>
}

