'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function SignupPage() {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setMessage('')
    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: { name: form.name },
        emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
      },
    })
    if (error) { setMessage(error.message); setLoading(false); return }
    if (data.session) router.replace('/home')
    else {
      setMessage('Your account is saved, but email confirmation is still active. Use the link in your email once, then return to Sign in.')
      setLoading(false)
    }
  }

  return <main className="auth">
    <section className="auth-art"><div className="wordmark">At 7</div></section>
    <section className="auth-form">
      <p className="eyebrow">7 moments | 1 month | together at 7</p>
      <h1>Create account</h1>
      <nav className="auth-choice" aria-label="Account access">
        <Link href="/login">Sign in</Link>
        <span className="active" aria-current="page">Create account</span>
      </nav>
      <p className="auth-help">Enter your details once. When your account is ready, At 7 will take you straight to your home page.</p>
      <form onSubmit={submit}>
        <div className="field"><label htmlFor="name">Name</label><input id="name" autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></div>
        <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required /></div>
        {message && <div className="error" role="status">{message}</div>}
        <button className="button" style={{ width: '100%' }} disabled={loading}>{loading ? 'Creating your account...' : 'Create account and continue'}</button>
      </form>
      <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
    </section>
  </main>
}

