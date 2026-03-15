interface EmailRecipient { email: string; name?: string }

interface SendEmailOptions {
  to: EmailRecipient
  subject: string
  htmlContent: string
  replyTo?: EmailRecipient
}

export async function sendEmail({ to, subject, htmlContent, replyTo }: SendEmailOptions) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY ?? '',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        email: process.env.BREVO_EMAIL_SENDER ?? 'noreply@lesalon.fr',
        name: process.env.BREVO_EMAIL_SENDER_NAME ?? 'Le Salon',
      },
      to: [to],
      subject,
      htmlContent,
      ...(replyTo ? { replyTo } : {}),
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`Brevo email error: ${err.message ?? res.status}`)
  }
  return res.json()
}
