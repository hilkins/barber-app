import type { ISmsProvider } from './provider'
import { BrevoSmsProvider } from './brevo'

class ConsoleSmsProvider implements ISmsProvider {
  async sendSms(to: string, message: string) {
    console.log(`[SMS] To: ${to}\n${message}`)
    return { success: true, messageId: 'console' }
  }
}

export function getSmsProvider(): ISmsProvider {
  const provider = process.env.SMS_PROVIDER ?? 'brevo'
  switch (provider) {
    case 'console': return new ConsoleSmsProvider()
    case 'brevo': return new BrevoSmsProvider()
    default: throw new Error(`Unknown SMS provider: ${provider}`)
  }
}
