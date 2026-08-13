import { NextRequest, NextResponse } from 'next/server'
import { sendBrevoEmail } from '@/lib/brevo'

export async function POST(req: NextRequest) {
  try {
    const { recipientEmail, senderName, letterTitle, unlockDate, unlockTime, appUrl } = await req.json()

    const unlockDatetime = new Date(unlockDate + 'T' + (unlockTime || '09:00') + ':00')
    const formattedDate = unlockDatetime.toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    })
    const formattedTime = unlockDatetime.toLocaleTimeString('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true,
    })

    const daysUntil = Math.ceil((unlockDatetime.getTime() - Date.now()) / 86400000)
    const isAlreadyUnlocked = daysUntil <= 0

    const data = await sendBrevoEmail({
      senderName: 'Arc',
      to: recipientEmail,
      subject: isAlreadyUnlocked
        ? `${senderName} sent you a letter on Arc`
        : `${senderName} sealed something for you â€” opens ${formattedDate}`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A letter for you</title>
</head>
<body style="margin:0;padding:0;background:#FAF7F2;font-family:'Georgia',serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F2;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">

          <!-- Logo -->
          <tr>
            <td style="text-align:center;padding-bottom:32px;">
              <div style="font-size:36px;letter-spacing:0.2em;color:#C97B3C;font-weight:300;">Arc</div>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:#FFFFFF;border-radius:20px;border:1px solid #E8DDD0;overflow:hidden;box-shadow:0 2px 12px rgba(44,32,24,0.08);">

              <!-- Top band -->
              <div style="background:linear-gradient(135deg,#F5E6D8,#F0E8DC);padding:32px 36px;text-align:center;border-bottom:1px solid #E8DDD0;">
                <div style="font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#A05E28;margin-bottom:12px;font-family:sans-serif;font-weight:500;">
                  ${isAlreadyUnlocked ? 'A letter arrived for you' : 'Something is on its way'}
                </div>
                <div style="font-size:28px;color:#2C2018;margin-bottom:8px;font-weight:400;line-height:1.3;">
                  ${letterTitle}
                </div>
                <div style="font-size:14px;color:#8B7355;font-family:sans-serif;font-weight:300;">
                  from ${senderName}
                </div>
              </div>

              <!-- Body -->
              <div style="padding:32px 36px;">
                ${isAlreadyUnlocked ? `
                  <p style="color:#2C2018;font-size:17px;line-height:1.8;margin:0 0 24px;font-weight:300;">
                    ${senderName} wrote you a letter on Arc. It's waiting for you right now.
                  </p>
                ` : `
                  <p style="color:#2C2018;font-size:17px;line-height:1.8;margin:0 0 16px;font-weight:300;">
                    ${senderName} wrote you something â€” but sealed it until
                    <strong style="color:#C97B3C;">${formattedDate} at ${formattedTime}</strong>.
                  </p>
                  <p style="color:#8B7355;font-size:15px;line-height:1.8;margin:0 0 24px;font-weight:300;">
                    ${daysUntil} day${daysUntil !== 1 ? 's' : ''} from now, you'll be able to read it.
                  </p>
                `}

                <!-- CTA -->
                <div style="text-align:center;margin:28px 0;">
                  <a href="${appUrl}/signup" style="display:inline-block;background:#C97B3C;color:white;text-decoration:none;padding:14px 32px;border-radius:12px;font-size:15px;font-weight:500;font-family:sans-serif;letter-spacing:0.01em;">
                    ${isAlreadyUnlocked ? 'Open your letter â†’' : 'Sign up to receive it â†’'}
                  </a>
                </div>

                <p style="color:#C4B49A;font-size:12px;line-height:1.7;margin:20px 0 0;text-align:center;font-family:sans-serif;">
                  Sign up with this email address (${recipientEmail}) to receive this letter.<br>
                  Arc is a place for letters worth waiting for.
                </p>
              </div>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="text-align:center;padding-top:24px;">
              <p style="color:#C4B49A;font-size:12px;font-family:sans-serif;margin:0;">
                Arc Â· Letters worth waiting for
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `,
    })

    return NextResponse.json({ success: true, id: data.messageId })
  } catch (err) {
    console.error('Send letter error:', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to send email' }, { status: 502 })
  }
}

