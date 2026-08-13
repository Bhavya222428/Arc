'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { countdown, monthLabel, revealLabel } from '@/lib/arc'

type SharedReveal = {
  circle_name: string
  month_start: string
  opens_at: string
  is_open: boolean
  submissions: { owner_name: string; arc_id: string; moments: { position: number; note: string | null; url: string; photo_expired: boolean }[] }[]
}

export default function SharedRevealPage() {
  const { token } = useParams<{ token: string }>()
  const [reveal, setReveal] = useState<SharedReveal | null>(null)
  const [failed, setFailed] = useState(false)
  const [, tick] = useState(0)

  const load = async () => {
    const { data, error } = await supabase.rpc('get_shared_reveal', { p_token: token })
    if (error || !data) setFailed(true)
    else setReveal(data as SharedReveal)
  }

  useEffect(() => {
    load()
    const timer = window.setInterval(() => { tick(value => value + 1); if (reveal && new Date(reveal.opens_at).getTime() <= Date.now()) load() }, 60_000)
    return () => window.clearInterval(timer)
  }, [token, reveal?.opens_at])

  if (failed) return <main className="page narrow"><Header /><div className="empty">This At 7 link is unavailable or has expired.</div></main>
  if (!reveal) return <main className="page narrow"><Header /><div className="empty">Loading...</div></main>

  if (!reveal.is_open) return <main className="page narrow reveal-waiting">
    <Header />
    <p className="eyebrow">{reveal.circle_name} | {monthLabel(reveal.month_start)}</p>
    <h1 className="display">See you at 7.</h1>
    <div className="countdown-display">{countdown(reveal.opens_at)}</div>
    <p className="lede">Everyone's completed month will appear here together on {revealLabel(reveal.opens_at)}. Anyone who misses the month will not delay the others.</p>
  </main>

  return <main className="page narrow">
    <Header />
    <p className="eyebrow">{reveal.circle_name} | open now</p>
    <h1 className="display">{monthLabel(reveal.month_start, false)}</h1>
    {reveal.submissions.map(submission => <section className="shared-person" key={submission.arc_id}>
      <div className="section-head"><h2>{submission.owner_name}</h2><span>7 moments</span></div>
      {submission.moments.map(moment => <figure className="moment-view" key={moment.position}>
        {moment.photo_expired || !moment.url
          ? <div className="moment-expired">Photo removed after six months</div>
          : <img src={moment.url} alt={`${submission.owner_name}'s moment ${moment.position}`} />}
        {moment.note && <figcaption>{moment.note}</figcaption>}
      </figure>)}
    </section>)}
    {reveal.submissions.length === 0 && <div className="empty">No completed months were added to this reveal.</div>}
  </main>
}

function Header() { return <div className="wordmark" style={{ marginBottom: 56 }}>At 7</div> }

