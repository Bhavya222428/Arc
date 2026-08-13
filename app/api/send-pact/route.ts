import { NextRequest, NextResponse } from 'next/server'
import { sendBrevoEmail } from '@/lib/brevo'

export async function POST(req: NextRequest) {
  try {
    const { partnerEmail, creatorName, pactTitle, pactDescription, dueDate, appUrl } = await req.json()

    const formattedDate = dueDate
      ? new Date(dueDate + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : null

    await sendBrevoEmail({
      senderName: 'Arc',
      to: partnerEmail,
      subject: `${creatorName} made a pact with you on Arc`,
      html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#FAF7F2;font-family:'Georgia',serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F2;padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
        <tr><td style="text-align:center;padding-bottom:32px;">
          <div style="font-size:36px;letter-spacing:0.2em;color:#C97B3C;font-weight:300;">Arc</div>
        </td></tr>
        <tr><td style="background:#FFFFFF;border-radius:20px;border:1px solid #E8DDD0;overflow:hidden;box-shadow:0 2px 12px rgba(44,32,24,0.08);">
          <div style="background:linear-gradient(135deg,#F5E6D8,#F0E8DC);padding:32px 36px;text-align:center;border-bottom:1px solid #E8DDD0;">
            <div style="font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#A05E28;margin-bottom:12px;font-family:sans-serif;font-weight:500;">A pact was made</div>
            <div style="font-size:28px;color:#2C2018;margin-bottom:8px;font-weight:400;">ðŸ¤</div>
            <div style="font-size:22px;color:#2C2018;margin-bottom:8px;font-weight:400;">${pactTitle}</div>
            <div style="font-size:14px;color:#8B7355;font-family:sans-serif;">with ${creatorName}</div>
          </div>
          <div style="padding:32px 36px;">
            ${pactDescription ? `<p style="color:#2C2018;font-size:17px;line-height:1.8;margin:0 0 16px;font-weight:300;font-style:italic;">"${pactDescription}"</p>` : ''}
            ${formattedDate ? `<p style="color:#8B7355;font-size:15px;line-height:1.8;margin:0 0 24px;font-family:sans-serif;">Due: <strong style="color:#C97B3C;">${formattedDate}</strong></p>` : ''}
            <p style="color:#2C2018;font-size:16px;line-height:1.8;margin:0 0 24px;font-weight:300;">Sign up on Arc to view your pact and hold each other accountable.</p>
            <div style="text-align:center;margin:28px 0;">
              <a href="${appUrl}/signup" style="display:inline-block;background:#C97B3C;color:white;text-decoration:none;padding:14px 32px;border-radius:12px;font-size:15px;font-weight:500;font-family:sans-serif;">View the pact â†’</a>
            </div>
            <p style="color:#C4B49A;font-size:12px;line-height:1.7;margin:20px 0 0;text-align:center;font-family:sans-serif;">Sign up with ${partnerEmail} to receive this pact.</p>
          </div>
        </td></tr>
        <tr><td style="text-align:center;padding-top:24px;">
          <p style="color:#C4B49A;font-size:12px;font-family:sans-serif;margin:0;">Arc Â· Letters worth waiting for</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Send pact error:', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to send email' }, { status: 502 })
  }
}

