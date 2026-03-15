import type { ISmsProvider } from './provider'
import { BrevoSmsProvider } from './brevo'

export function getSmsProvider(): ISmsProvider {
  const provider = process.env.SMS_PROVIDER ?? 'brevo'
  switch (provider) {
    case 'brevo': return new BrevoSmsProvider()
    default: throw new Error(`Unknown SMS provider: ${provider}`)
  }
}
