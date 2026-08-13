'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function ReflectPage() {
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [availableYears, setAvailableYears] = useState<number[]>([])
  const [memoryCount, setMemoryCount] = useState(0)
  const [reflection, setReflection] = useState('')
  const [loading, setLoading] = useState(false)
  const [userName, setUserName] = useState('you')

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      setUserName(session.user.user_metadata?.name?.split(' ')[0] || 'you')

      const { data } = await supabase
        .from('memories')
        .select('memory_date')
        .eq('user_id', session.user.id)

      if (data && data.length > 0) {
        const years = Array.from(new Set(data.map(m => parseInt(m.memory_date.split('-')[0]))))
          .sort((a, b) => b - a)
        setAvailableYears(years)
        setSelectedYear(years[0])
      }
    }
    init()
  }, [])

  useEffect(() => {
    const count = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const { count } = await supabase
        .from('memories')
        .select('id', { count: 'exact' })
        .eq('user_id', session.user.id)
        .gte('memory_date', `${selectedYear}-01-01`)
        .lte('memory_date', `${selectedYear}-12-31`)
      setMemoryCount(count || 0)
    }
    count()
    setReflection('')
  }, [selectedYear])

  const generateReflection = async () => {
    setLoading(true)
    setReflection('')

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return

    const { data: memories } = await supabase
      .from('memories')
      .select('title, content, memory_date, tags')
      .eq('user_id', session.user.id)
      .gte('memory_date', `${selectedYear}-01-01`)
      .lte('memory_date', `${selectedYear}-12-31`)
      .order('memory_date', { ascending: true })

    const { data: letters } = await supabase
      .from('future_letters')
      .select('title, content, created_at')
      .eq('user_id', session.user.id)
      .gte('created_at', `${selectedYear}-01-01`)
      .lte('created_at', `${selectedYear}-12-31`)

    const res = await fetch('/api/reflect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memories, letters, year: selectedYear, name: userName }),
    })

    const data = await res.json()
    setReflection(data.reflection || 'Could not generate reflection.')
    setLoading(false)
  }

  const currentYear = new Date().getFullYear()
  const years = availableYears.length > 0 ? availableYears : [currentYear]

  return (
    <div style={{ padding: '40px 32px', maxWidth: '680px', margin: '0 auto', animation: 'fadeIn 0.4s ease-out' }}>
      <div style={{ marginBottom: '48px' }}>
        <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '36px', fontWeight: 400, color: 'var(--text)', marginBottom: '6px' }}>
          Reflect
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
          AI-generated reflections on your year
        </p>
      </div>

      {/* Year selector */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', padding: '28px', marginBottom: '24px' }}>
        <label style={{ marginBottom: '14px' }}>Choose a year</label>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '20px' }}>
          {years.map(year => (
            <button
              key={year}
              onClick={() => setSelectedYear(year)}
              style={{
                padding: '8px 20px',
                borderRadius: '8px',
                border: `1px solid ${selectedYear === year ? 'var(--accent-dim)' : 'var(--border)'}`,
                background: selectedYear === year ? 'var(--accent-glow)' : 'var(--bg-elevated)',
                color: selectedYear === year ? 'var(--accent)' : 'var(--text-muted)',
                fontSize: '14px',
                fontFamily: 'Cormorant Garamond, serif',
                fontWeight: selectedYear === year ? 500 : 300,
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {year}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {memoryCount === 0
              ? `No memories recorded for ${selectedYear}`
              : `${memoryCount} ${memoryCount === 1 ? 'memory' : 'memories'} in ${selectedYear}`
            }
          </span>

          <button
            onClick={generateReflection}
            disabled={loading || memoryCount === 0}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '10px 20px',
              background: loading || memoryCount === 0 ? 'var(--bg-elevated)' : 'var(--accent)',
              color: loading || memoryCount === 0 ? 'var(--text-faint)' : '#0B0A09',
              border: 'none', borderRadius: '8px',
              fontSize: '13px', fontWeight: 500,
              cursor: loading || memoryCount === 0 ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
              fontFamily: 'DM Sans, sans-serif',
            }}
          >
            {loading ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} style={{ animation: 'spin 1s linear infinite' }}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
                Reflecting...
              </>
            ) : (
              <>
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
                </svg>
                Generate reflection
              </>
            )}
          </button>
        </div>
      </div>

      {/* Reflection output */}
      {reflection && (
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '12px',
          padding: '36px',
          animation: 'slideUp 0.5s ease-out',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
            <div style={{ width: '1px', height: '32px', background: 'var(--accent-dim)' }} />
            <span style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '13px', color: 'var(--accent)', letterSpacing: '0.15em' }}>
              {selectedYear} â€” A reflection
            </span>
          </div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '18px', color: 'var(--text)', lineHeight: 2, fontWeight: 300, whiteSpace: 'pre-wrap' }}>
            {reflection}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading && !reflection && memoryCount === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-faint)' }}>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '40px', marginBottom: '16px' }}>âœ¦</div>
          <p style={{ fontSize: '14px' }}>Add memories to {selectedYear} first, then come back to reflect.</p>
        </div>
      )}

      {!loading && !reflection && memoryCount > 0 && (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-faint)', fontSize: '13px' }}>
          Click "Generate reflection" to see an AI analysis of your {selectedYear}.
        </div>
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

