import { describe, it, expect } from 'vitest'
import { generateSlots } from '@/lib/availability/slots'

describe('generateSlots', () => {
  it('generates slots from simple availability', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '12:00' }],
      exceptions: [], existingBookings: [],
      serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots).toHaveLength(6)
    expect(slots[0].start).toBe('09:00')
    expect(slots[5].start).toBe('11:30')
  })

  it('excludes conflicting booking slots', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '12:00' }],
      exceptions: [],
      existingBookings: [{ start_at: '2026-03-16T09:00:00Z', end_at: '2026-03-16T09:30:00Z' }],
      serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots.find(s => s.start === '09:00')).toBeUndefined()
    expect(slots.find(s => s.start === '09:30')).toBeDefined()
  })

  it('returns empty when no availability that day', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 2, start_time: '09:00', end_time: '18:00' }],
      exceptions: [], existingBookings: [],
      serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots).toHaveLength(0)
  })

  it('blocks all day on unavailable_all_day exception', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '18:00' }],
      exceptions: [{ date: '2026-03-16', unavailable_all_day: true }],
      existingBookings: [], serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots).toHaveLength(0)
  })

  it('applies reduced hours from partial exception', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '18:00' }],
      exceptions: [{ date: '2026-03-16', unavailable_all_day: false, start_time: '11:00', end_time: '18:00' }],
      existingBookings: [], serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots[0].start).toBe('11:00')
    expect(slots.find(s => s.start === '09:00')).toBeUndefined()
  })
})
