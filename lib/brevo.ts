type BrevoMessage = { to: string; subject: string; html: string; senderName: string }

export async function sendBrevoEmail(message: BrevoMessage) {
  const apiKey = process.env.BREVO_API_KEY
  const senderEmail = process.env.BREVO_SENDER_EMAIL
  if (!apiKey || !senderEmail) throw new Error('Automatic email is not configured')

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { accept: 'application/json', 'api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: { name: message.senderName, email: senderEmail },
      to: [{ email: message.to }],
      subject: message.subject,
      htmlContent: message.html,
    }),
  })
  const result = await response.json().catch(() => ({})) as { message?: string; messageId?: string }
  if (!response.ok) throw new Error(result.message || `Brevo rejected the email (${response.status})`)
  return result
}

