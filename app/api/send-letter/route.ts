import { NextRequest, NextResponse } from 'next/server'
import { escapeHtml, requireUser } from '@/lib/api-auth'
import { sendBrevoEmail } from '@/lib/brevo'

export async function POST(req: NextRequest) {
  const auth = await requireUser(req)
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  const recipientEmail = String(body.recipientEmail || '').trim().toLowerCase()
  const title = String(body.title || '').trim()
  const unlockAt = String(body.unlockAt || '')
  if (!recipientEmail.includes('@') || !title || !Number.isFinite(new Date(unlockAt).getTime())) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  const { data: letter } = await auth.client.from('future_letters').select('id,sender_name').eq('user_id', auth.user.id).eq('recipient_email', recipientEmail).eq('title', title).eq('unlock_at', unlockAt).maybeSingle()
  if (!letter) return NextResponse.json({ error: 'Letter not found' }, { status: 403 })
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  const sender = escapeHtml(letter.sender_name || 'Someone')
  const safeTitle = escapeHtml(title)
  const opening = new Date(unlockAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long', timeStyle: 'short' })
  try {
    const data = await sendBrevoEmail({
    senderName: 'At 7',
    to: recipientEmail,
    subject: `${sender} sealed something for later`,
    html: `<div style="font-family:Arial,sans-serif;max-width:540px;margin:auto;padding:40px 20px;color:#111"><h1 style="font-size:32px">At 7</h1><p>${sender} wrote you a letter called <strong>${safeTitle}</strong>.</p><p>It opens ${escapeHtml(opening)}.</p><p><a href="${appUrl}/login" style="display:inline-block;background:#111;color:#fff;padding:12px 18px;text-decoration:none">Open At 7</a></p><p style="color:#777;font-size:12px">The letter is stored as text. No photo is attached to this email.</p></div>`,
    })
    return NextResponse.json({ success: true, id: data.messageId })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Email delivery failed' }, { status: 502 })
  }
}

