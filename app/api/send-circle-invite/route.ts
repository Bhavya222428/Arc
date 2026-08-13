import { NextRequest, NextResponse } from 'next/server'
import { escapeHtml, requireUser } from '@/lib/api-auth'
import { sendBrevoEmail } from '@/lib/brevo'

export async function POST(req: NextRequest) {
  const auth = await requireUser(req)
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { circleId, recipientEmail } = await req.json()
  const email = String(recipientEmail || '').trim().toLowerCase()
  if (!circleId || !email.includes('@')) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const { data: circle } = await auth.client.from('circles').select('id,name,owner_id').eq('id', circleId).eq('owner_id', auth.user.id).maybeSingle()
  const { data: member } = await auth.client.from('circle_members').select('id').eq('circle_id', circleId).eq('email', email).maybeSingle()
  if (!circle || !member) return NextResponse.json({ error: 'Invitation not found' }, { status: 403 })
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  try {
    const data = await sendBrevoEmail({
      senderName: 'At 7', to: email, subject: `You have been invited to ${circle.name} on At 7`,
      html: `<div style="font-family:Arial,sans-serif;max-width:540px;margin:auto;padding:40px 20px;color:#111"><h1 style="font-size:32px">At 7</h1><p>You have been invited to <strong>${escapeHtml(circle.name)}</strong>.</p><p>Create your account with this email address, then add your seven moments for the month.</p><p><a href="${escapeHtml(appUrl)}/signup" style="display:inline-block;background:#111;color:#fff;padding:12px 18px;text-decoration:none">Join the circle</a></p></div>`,
    })
    return NextResponse.json({ success: true, id: data.messageId })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invitation delivery failed' }, { status: 502 })
  }
}

