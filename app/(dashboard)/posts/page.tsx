'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Post = { id: string; user_id: string; content: string; post_month: string; created_at: string; author_name?: string }

export default function PostsPage() {
  const [myPost, setMyPost] = useState<Post | null>(null)
  const [circlePosts, setCirclePosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [showCompose, setShowCompose] = useState(false)
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  const thisMonth = new Date().toISOString().slice(0, 7)
  const thisMonthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const MAX = 1000

  const fetchPosts = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return

    const { data: mine } = await supabase.from('posts')
      .select('*').eq('user_id', session.user.id).eq('post_month', thisMonth).limit(1)
    setMyPost(mine?.[0] || null)

    // Circle = people I've exchanged letters with
    const [{ data: sent }, { data: received }] = await Promise.all([
      supabase.from('future_letters').select('recipient_email').eq('user_id', session.user.id),
      supabase.from('future_letters').select('user_id, sender_name').eq('recipient_email', session.user.email),
    ])

    const circleUserIds = Array.from(new Set((received || []).map(l => l.user_id))).filter(id => id !== session.user.id)
    const nameMap: Record<string, string> = {}
    ;(received || []).forEach(l => { if (l.sender_name) nameMap[l.user_id] = l.sender_name })

    // Also find users who received letters from me
    const sentEmails = Array.from(new Set((sent || []).map(l => l.recipient_email))).filter(e => e !== session.user.email)
    if (sentEmails.length > 0) {
      const { data: sentUsers } = await supabase.from('future_letters')
        .select('user_id, sender_name').in('recipient_email', sentEmails).neq('user_id', session.user.id)
      sentUsers?.forEach(l => { if (!circleUserIds.includes(l.user_id)) { circleUserIds.push(l.user_id); if (l.sender_name) nameMap[l.user_id] = l.sender_name } })
    }

    if (circleUserIds.length === 0) { setCirclePosts([]); setLoading(false); return }

    const { data: posts } = await supabase.from('posts')
      .select('*').in('user_id', circleUserIds).order('post_month', { ascending: false }).limit(20)

    setCirclePosts((posts || []).map(p => ({ ...p, author_name: nameMap[p.user_id] || 'Someone in your circle' })))
    setLoading(false)
  }

  useEffect(() => { fetchPosts() }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return
    setSaving(true)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    await supabase.from('posts').insert({ user_id: session.user.id, content: content.trim(), post_month: thisMonth })
    setContent(''); setShowCompose(false); setSaving(false); fetchPosts()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this post?')) return
    await supabase.from('posts').delete().eq('id', id); fetchPosts()
  }

  const formatMonth = (m: string) => {
    const [y, mo] = m.split('-')
    return new Date(parseInt(y), parseInt(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '32px 20px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
        <div>
          <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '32px', fontWeight: 400, color: 'var(--text)', marginBottom: '4px' }}>Posts</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>One deliberate post per month</p>
        </div>
        {!myPost && <button onClick={() => setShowCompose(true)} style={{ padding: '10px 18px', background: 'var(--accent)', color: 'white', border: 'none', borderRadius: '12px', fontSize: '14px', fontWeight: 500, cursor: 'pointer', fontFamily: 'DM Sans, sans-serif' }}>Write</button>}
      </div>

      {!myPost && !showCompose && (
        <div style={{ background: 'linear-gradient(135deg,var(--accent-light),var(--bg-warm))', border: '1px solid var(--border)', borderRadius: '20px', padding: '28px', marginBottom: '28px', cursor: 'pointer' }} onClick={() => setShowCompose(true)}>
          <div style={{ fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent-dim)', marginBottom: '8px', fontWeight: 500 }}>{thisMonthLabel}</div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '22px', color: 'var(--text)', marginBottom: '8px' }}>What's worth saying this month?</div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.7 }}>One post. No likes. Just something real.</div>
        </div>
      )}

      {showCompose && (
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '24px', marginBottom: '28px', boxShadow: 'var(--shadow)', animation: 'slideDown 0.3s ease-out' }}>
          <div style={{ fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: '16px', fontWeight: 500 }}>{thisMonthLabel}</div>
          <form onSubmit={handleSubmit}>
            <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="What happened this month worth remembering?" rows={8} maxLength={MAX} style={{ resize: 'none', fontSize: '16px', lineHeight: 1.8, fontFamily: 'Cormorant Garamond, serif', background: 'transparent', border: 'none', boxShadow: 'none', padding: '0', marginBottom: '16px' }} autoFocus />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: content.length > MAX * 0.9 ? 'var(--accent)' : 'var(--text-faint)' }}>{MAX - content.length} left</span>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="button" onClick={() => setShowCompose(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving || !content.trim()} style={{ padding: '10px 20px', background: content.trim() ? 'var(--accent)' : 'var(--bg-elevated)', color: content.trim() ? 'white' : 'var(--text-faint)', border: 'none', borderRadius: '10px', fontSize: '14px', fontWeight: 500, cursor: content.trim() ? 'pointer' : 'not-allowed', fontFamily: 'DM Sans, sans-serif', transition: 'all 0.2s' }}>
                  {saving ? 'Posting...' : 'Post'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {loading && <div style={{ color: 'var(--text-faint)', padding: '40px 0', textAlign: 'center' }}>Loading...</div>}

      {myPost && (
        <div style={{ marginBottom: '28px' }}>
          <div style={{ fontSize: '11px', letterSpacing: '0.12em', color: 'var(--accent)', textTransform: 'uppercase', marginBottom: '12px', fontWeight: 500 }}>Your post Â· {thisMonthLabel}</div>
          <div style={{ background: 'var(--bg-card)', border: '1.5px solid var(--accent-light)', borderRadius: '20px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
            <div style={{ padding: '20px 24px 0', display: 'flex', justifyContent: 'space-between' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-faint)' }}>You Â· {formatMonth(myPost.post_month)}</div>
              <button onClick={() => handleDelete(myPost.id)} style={{ background: 'none', border: 'none', color: 'var(--text-faint)', fontSize: '18px', cursor: 'pointer' }}>Ã—</button>
            </div>
            <div style={{ padding: '12px 24px 24px' }}>
              <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '19px', lineHeight: 1.9, color: 'var(--text)', whiteSpace: 'pre-wrap', fontWeight: 300 }}>{myPost.content}</p>
            </div>
          </div>
        </div>
      )}

      {circlePosts.length > 0 && (
        <div>
          <div style={{ fontSize: '11px', letterSpacing: '0.12em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '12px', fontWeight: 500 }}>From your circle</div>
          {circlePosts.map((post, i) => (
            <div key={post.id} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)', marginBottom: '14px', animation: `slideUp 0.4s ease-out ${i * 0.05}s both` }}>
              <div style={{ padding: '20px 24px 0' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-faint)' }}>{post.author_name} Â· {formatMonth(post.post_month)}</div>
              </div>
              <div style={{ padding: '12px 24px 24px' }}>
                <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '19px', lineHeight: 1.9, color: 'var(--text)', whiteSpace: 'pre-wrap', fontWeight: 300 }}>{post.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && circlePosts.length === 0 && myPost && (
        <div style={{ textAlign: 'center', padding: '32px 20px', background: 'var(--bg-elevated)', borderRadius: '16px' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: 1.7 }}>Your circle is empty. Send letters to people â€” once they sign up and post, you'll see their posts here.</p>
        </div>
      )}

      {!loading && !myPost && circlePosts.length === 0 && !showCompose && (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: '48px', color: 'var(--text-faint)', marginBottom: '16px' }}>I</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '16px', marginBottom: '6px' }}>Your first post starts your arc.</p>
        </div>
      )}

      {myPost && (
        <div style={{ textAlign: 'center', marginTop: '24px', padding: '16px', background: 'var(--bg-elevated)', borderRadius: '14px' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Posted for {thisMonthLabel}. <span style={{ color: 'var(--text-faint)' }}>Come back next month.</span></div>
        </div>
      )}
    </div>
  )
}

