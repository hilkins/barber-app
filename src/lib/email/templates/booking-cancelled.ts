// Stub — full implementation in Task 12
export function bookingCancelledTemplate(_data: {
  clientName: string; barberName: string; serviceName: string; date: string; time: string; reason?: string
}) {
  return { subject: 'Annulation de votre réservation', html: '' }
}
