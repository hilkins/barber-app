import type { ISmsProvider } from './provider'

export class BrevoSmsProvider implements ISmsProvider {
  async sendSms(to: string, message: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const res = await fetch('https://api.brevo.com/v3/transactionalSMS/sms', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_SMS_API_KEY ?? '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: process.env.BREVO_SMS_SENDER ?? 'Salon',
        recipient: to,
        content: message,
      }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      return { success: false, error: err.message ?? 'Brevo SMS error' }
    }
    const data = await res.json()
    return { success: true, messageId: data.messageId }
  }
}
