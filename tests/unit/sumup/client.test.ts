import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockFetch = vi.fn()
global.fetch = mockFetch
beforeEach(() => mockFetch.mockReset())

describe('createSumupAuthorize', () => {
  it('calls SumUp checkouts endpoint', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'chk_123' }) })
    const { createSumupAuthorize } = await import('@/lib/sumup/client')
    const result = await createSumupAuthorize({ amount: 2500, currency: 'EUR', checkoutReference: 'ref' })
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('/checkouts'), expect.any(Object))
    expect(result.id).toBe('chk_123')
  })

  it('throws on API error', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, json: async () => ({ message: 'Unauthorized' }) })
    const { createSumupAuthorize } = await import('@/lib/sumup/client')
    await expect(createSumupAuthorize({ amount: 100, currency: 'EUR', checkoutReference: 'ref' }))
      .rejects.toThrow('SumUp error')
  })
})
