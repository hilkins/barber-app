import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('getSmsProvider', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    delete process.env.SMS_PROVIDER
  })

  it('returns BrevoSmsProvider when SMS_PROVIDER=brevo', async () => {
    process.env.SMS_PROVIDER = 'brevo'
    const { getSmsProvider } = await import('@/lib/sms/factory')
    const provider = getSmsProvider()
    expect(provider.constructor.name).toBe('BrevoSmsProvider')
  })

  it('throws on unknown provider', async () => {
    process.env.SMS_PROVIDER = 'unknown'
    const { getSmsProvider } = await import('@/lib/sms/factory')
    expect(() => getSmsProvider()).toThrow('Unknown SMS provider')
  })
})
