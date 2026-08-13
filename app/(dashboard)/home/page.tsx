'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, type FutureLetter } from '@/lib/supabase'

function useCountdown(unlockDate: string, unlockTime?: string) {
  const [timeLeft, setTimeLeft] = useState('')
  useEffect(() => {
    const calc = () => {
      const time = unlockTime || '09:00'
      const target = new Date(unlockDate + 'T' + time + ':00')
      const now = new Date()
      const diff = target.getTime() - now.getTime()
      if (diff <= 0) { setTimeLeft('Now'); return }
      const days = Math.floor(diff / 86400000)
      const hours = Math.floor((diff % 86400000) / 3600000)
      const mins = Math.floor((diff % 3600000) / 60000)
      if (days > 0) setTimeLeft(`${days}d ${hours}h`)
      else if (hours > 0) setTimeLeft(`${hours}h ${mins}m`)
      else setTimeLeft(`${mins}m`)
    }
    calc()
    const t = setInterval(calc, 30000)
    return () => clearInterval(t)
  }, [unlockDate, unlockTime])
  return timeLeft
}

function CountdownEnvelope({ letter }: { letter: FutureLetter }) {
  const timeLeft = useCountdown(letter.unlock_date, letter.unlock_time || '09:00')
  const isUnlocked = letter.is_unlocked || timeLeft === 'Now'

  return (
    <Link href="/letters" style={{ textDecoration: 'none' }}>
      <div style={{
        background: isUnlocked ? 'var(--accent)' : 'var(--bg-card)',
        border: `1px solid ${isUnlocked ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: '20px',
        padding: '24px',
        marginBottom: '12px',
        boxShadow: isUnlocked ? '0 4px 20px rgba(201,123,60,0.25)' : 'var(--shadow-sm)',
        transition: 'all 0.3s',
        cursor: 'pointer',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {isUnlocked && (
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'linear-gradient(135deg, rgba(255,255,255,0.1) 0%, transparent 50%)', pointerEvents: 'none' }} />
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: '12px', letterSpacing: '0.1em', textTransform: 'uppercase', color: isUnlocked ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)', marginBottom: '6px', fontWeight: 500 }}>
              {isUnlocked ? 'âœ¦ Arrived' : 'In transit'}
            </div>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', color: isUnlocked ? 'white' : 'var(--text)', fontWeight: 500 }}>
              {letter.title}
            </div>
            <div style={{ fontSize: '13px', color: isUnlocked ? 'rgba(255,255,255,0.7)' : 'var(--text-muted)', marginTop: '4px' }}>
              To: {letter.recipient_label}
            </div>
          </div>

          <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '16px' }}>
            {isUnlocked ? (
              <div style={{ fontSize: '28px' }}>ðŸ“¬</div>
            ) : (
              <>
                <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '28px', fontWeight: 500, color: 'var(--accent)', lineHeight: 1 }}>
                  {timeLeft}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--text-faint)', marginTop: '2px', letterSpacing: '0.08em' }}>remaining</div>
              </>
            )}
          </div>
        </div>

        {!isUnlocked && (
          <div style={{ marginTop: '16px', height: '3px', background: 'var(--bg-elevated)', borderRadius: '2px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              background: 'linear-gradient(90deg, var(--accent-light), var(--accent))',
              borderRadius: '2px',
              width: '60%',
              animation: 'shimmer 2s infinite linear',
              backgroundSize: '200% 100%',
            }} />
          </div>
        )}
      </div>
    </Link>
  )
}

export default function HomePage() {
  const router = useRouter()
  const [userName, setUserName] = useState('')
  const [letters, setLetters] = useState<FutureLetter[]>([])
  const [unlockedCount, setUnlockedCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [hasPostedThisMonth, setHasPostedThisMonth] = useState(false)

  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.replace('/login'); return }

      setUserName(session.user.user_metadata?.name?.split(' ')[0] || 'there')

      const todayStr = new Date().toISOString().split('T')[0]
      const thisMonth = new Date().toISOString().slice(0, 7)

      // Auto-unlock incoming letters whose date has passed
      await supabase.from('future_letters').update({ is_unlocked: true })
        .eq('recipient_email', session.user.email)
        .neq('user_id', session.user.id)
        .lte('unlock_date', todayStr)
        .eq('is_unlocked', false)

      // Only fetch letters sent TO me by others
      const { data: allLetters } = await supabase.from('future_letters')
        .select('*')
        .eq('recipient_email', session.user.email)
        .neq('user_id', session.user.id)
        .order('unlock_date', { ascending: true })
        .limit(6)

      const { count } = await supabase.from('future_letters')
        .select('id', { count: 'exact' })
        .eq('recipient_email', session.user.email)
        .neq('user_id', session.user.id)
        .eq('is_unlocked', true)

      const { data: posts } = await supabase.from('posts')
        .select('id').eq('user_id', session.user.id).eq('post_month', thisMonth).limit(1)

      setLetters(allLetters || [])
      setUnlockedCount(count || 0)
      setHasPostedThisMonth((posts?.length || 0) > 0)
      setLoading(false)
    }
    init()
  }, [router])

  const incoming = letters.filter(l => !l.is_unlocked)
  const unlocked = letters.filter(l => l.is_unlocked)

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '32px 20px 20px' }}>
      {/* Greeting */}
      <div style={{ marginBottom: '32px', animation: 'fadeIn 0.5s ease-out' }}>
        <div style={{ fontSize: '13px', color: 'var(--text-faint)', marginBottom: '4px', letterSpacing: '0.04em' }}>{today}</div>
        <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '36px', fontWeight: 400, color: 'var(--text)', lineHeight: 1.2 }}>
          {greeting()},<br />{userName}.
        </h1>
      </div>

      {loading && (
        <div style={{ color: 'var(--text-faint)', fontSize: '14px', padding: '40px 0' }}>Loading your arc...</div>
      )}

      {!loading && (
        <div style={{ animation: 'slideUp 0.4s ease-out' }}>

          {/* Unlocked letters */}
          {unlocked.length > 0 && (
            <div style={{ marginBottom: '28px' }}>
              <div style={{ fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: '12px', fontWeight: 500 }}>
                Something arrived âœ¦
              </div>
              {unlocked.slice(0, 2).map(l => <CountdownEnvelope key={l.id} letter={l} />)}
            </div>
          )}

          {/* Sealed letters */}
          {incoming.length > 0 && (
            <div style={{ marginBottom: '28px' }}>
              <div style={{ fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '12px', fontWeight: 500 }}>
                In transit
              </div>
              {incoming.slice(0, 3).map(l => <CountdownEnvelope key={l.id} letter={l} />)}
            </div>
          )}

          {/* Monthly post nudge */}
          {!hasPostedThisMonth && (
            <Link href="/posts" style={{ textDecoration: 'none' }}>
              <div style={{
                background: 'var(--bg-elevated)',
                border: '1px dashed var(--border-dark)',
                borderRadius: '20px',
                padding: '24px',
                marginBottom: '28px',
                cursor: 'pointer',
              }}>
                <div style={{ fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 500 }}>
                  {new Date().toLocaleDateString('en-US', { month: 'long' })} post
                </div>
                <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '20px', color: 'var(--text-muted)', fontWeight: 400 }}>
                  You haven't posted this month yet.
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-faint)', marginTop: '6px' }}>
                  One deliberate post. That's all. â†’
                </div>
              </div>
            </Link>
          )}

          {/* Empty state */}
          {letters.length === 0 && hasPostedThisMonth && (
            <div style={{ textAlign: 'center', padding: '60px 0' }}>
              <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '52px', color: 'var(--text-faint)', marginBottom: '16px' }}>âœ¦</div>
              <p style={{ color: 'var(--text-muted)', fontSize: '16px', marginBottom: '8px' }}>Your arc is just beginning.</p>
              <p style={{ color: 'var(--text-faint)', fontSize: '13px', lineHeight: 1.7 }}>Write your first letter. Send it to someone you love â€” or to your future self.</p>
            </div>
          )}

          {/* Quick actions */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
            <Link href="/letters" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '20px', cursor: 'pointer', transition: 'all 0.15s' }}>
                <div style={{ fontSize: '22px', marginBottom: '8px' }}>âœ‰ï¸</div>
                <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text)', marginBottom: '2px' }}>Write a letter</div>
                <div style={{ fontSize: '12px', color: 'var(--text-faint)' }}>Sealed until you're ready</div>
              </div>
            </Link>
            <Link href="/circle" style={{ textDecoration: 'none' }}>
              <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '20px', cursor: 'pointer', transition: 'all 0.15s' }}>
                <div style={{ fontSize: '22px', marginBottom: '8px' }}>ðŸ¤</div>
                <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text)', marginBottom: '2px' }}>Make a pact</div>
                <div style={{ fontSize: '12px', color: 'var(--text-faint)' }}>A promise to keep</div>
              </div>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

