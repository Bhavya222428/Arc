import { NextRequest, NextResponse } from 'next/server'
import { escapeHtml, requireUser } from '@/lib/api-auth'
import { sendBrevoEmail } from '@/lib/brevo'

export async function POST(req: NextRequest) {
  const auth = await requireUser(req)
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { revealId, shareUrl } = await req.json()
  if (!revealId || !String(shareUrl).startsWith(req.nextUrl.origin)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  const { data: reveal } = await auth.client.from('circle_reveals').select('id,month_start,opens_at,circles(name,circle_members(email))').eq('id', revealId).maybeSingle()
  if (!reveal || new Date(reveal.opens_at).getTime() > Date.now()) return NextResponse.json({ error: 'Reveal is not open' }, { status: 403 })
  const circle = Array.isArray(reveal.circles) ? reveal.circles[0] : reveal.circles
  const circleName = escapeHtml(circle?.name || 'Your circle')
  const members = (circle?.circle_members || []) as { email: string }[]
  const { data: delivered } = await auth.client.from('email_deliveries').select('recipient_email').eq('reveal_id', revealId).eq('kind', 'reveal')
  const alreadySent = new Set((delivered || []).map(item => item.recipient_email))
  const recipients = Array.from(new Set(members.map(member => member.email.toLowerCase()))).filter(email => !alreadySent.has(email))
  const month = new Date(`${reveal.month_start}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const results = await Promise.all(recipients.map(async recipient => {
    try {
      const data = await sendBrevoEmail({
      senderName: 'At 7',
      to: recipient,
      subject: `${circleName}'s ${month} reveal is open`,
      html: `<div style="font-family:Arial,sans-serif;max-width:540px;margin:auto;padding:40px 20px;color:#111"><h1 style="font-size:32px">At 7</h1><p><strong>${circleName}</strong>'s ${escapeHtml(month)} moments are ready.</p><p><a href="${escapeHtml(String(shareUrl))}" style="display:inline-block;background:#111;color:#fff;padding:12px 18px;text-decoration:none">Open the reveal</a></p><p style="color:#777;font-size:12px">Photos stay privately stored in At 7. This email contains only the reveal link.</p></div>`,
      })
      await auth.client.from('email_deliveries').insert({ reveal_id: revealId, recipient_email: recipient, kind: 'reveal', provider_id: data.messageId || null })
      return { recipient, ok: true }
    } catch (error) {
      console.error('[send-reveal] delivery failed', { recipient, error: error instanceof Error ? error.message : String(error) })
      return { recipient, ok: false }
    }
  }))
  const sent = results.filter(result => result.ok).length
  return NextResponse.json({ sent, total: recipients.length }, { status: sent === recipients.length ? 200 : 502 })
}

