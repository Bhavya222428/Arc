'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const linkError = hash.get('error_description')
    if (linkError) setError(linkError.replace(/\+/g, ' '))

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/home')
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace('/home')
    })
    return () => data.subscription.unsubscribe()
  }, [router])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message === 'Invalid login credentials'
        ? 'That email and password do not match. If this is your first visit, choose Create account.'
        : error.message)
      setLoading(false)
      return
    }
    router.replace('/home')
  }

  return <main className="auth">
    <section className="auth-art"><div className="wordmark">At 7</div></section>
    <section className="auth-form">
      <p className="eyebrow">7 moments | 1 month | together at 7</p>
      <h1>Sign in</h1>
      <nav className="auth-choice" aria-label="Account access">
        <span className="active" aria-current="page">Sign in</span>
        <Link href="/signup">Create account</Link>
      </nav>
      <p className="auth-help">Use the email and password you chose when you created your account.</p>
      <form onSubmit={submit}>
        <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></div>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="button" style={{ width: '100%' }} disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
      </form>
      <p className="auth-switch">Not sure whether you have an account? Try signing in. If it does not work, choose <Link href="/signup">Create account</Link>.</p>
    </section>
  </main>
}

