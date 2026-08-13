'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

const nav = [
  { href: '/home', label: 'Home', icon: 'M3 11.5 12 4l9 7.5V21h-6v-6H9v6H3z' },
  { href: '/story', label: 'Months', icon: 'M5 4h14v16H5zM9 4v16' },
  { href: '/circle', label: 'Circles', icon: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 8h4M19 6v4' },
  { href: '/letters', label: 'Later', icon: 'M4 5h16v14H4zM4 7l8 6 8-6' },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace('/login')
      else setReady(true)
    })
  }, [router])

  const signOut = async () => {
    await supabase.auth.signOut()
    router.replace('/login')
  }

  if (!ready) return <main className="page"><p className="eyebrow">At 7</p></main>

  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/home" className="wordmark">At 7</Link>
        <nav className="desktop-nav" aria-label="Primary">
          {nav.map(item => <Link key={item.href} href={item.href} className={`nav-link ${path.startsWith(item.href) ? 'active' : ''}`}>{item.label}</Link>)}
        </nav>
        <button className="signout" onClick={signOut}>Sign out</button>
      </header>
      {children}
      <nav className="mobile-nav" aria-label="Primary">
        {nav.map(item => (
          <Link key={item.href} href={item.href} className={path.startsWith(item.href) ? 'active' : ''}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={item.icon} /></svg>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}

