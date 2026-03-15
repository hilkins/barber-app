interface CancelledData {
  clientName: string
  barberName: string
  serviceName: string
  date: string
  time: string
  reason?: string
}

export function bookingCancelledTemplate({ clientName, barberName, serviceName, date, time, reason }: CancelledData) {
  const subject = `Annulation de votre réservation — ${date} à ${time}`
  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1a1a1a">
  <h1 style="font-size:1.5rem;margin-bottom:8px">Réservation annulée</h1>
  <p>Bonjour ${clientName},</p>
  <p>Votre réservation a été annulée.</p>
  <table style="width:100%;border-collapse:collapse;margin:16px 0">
    <tr><td style="padding:8px;border-bottom:1px solid #eee;color:#666">Coiffeur</td><td style="padding:8px;border-bottom:1px solid #eee;font-weight:600">${barberName}</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;color:#666">Prestation</td><td style="padding:8px;border-bottom:1px solid #eee;font-weight:600">${serviceName}</td></tr>
    <tr><td style="padding:8px;border-bottom:1px solid #eee;color:#666">Date</td><td style="padding:8px;border-bottom:1px solid #eee;font-weight:600">${date}</td></tr>
    <tr><td style="padding:8px;color:#666">Heure</td><td style="padding:8px;font-weight:600">${time}</td></tr>
    ${reason ? `<tr><td style="padding:8px;color:#666">Motif</td><td style="padding:8px">${reason}</td></tr>` : ''}
  </table>
  <p style="color:#666;font-size:0.875rem">Vous pouvez prendre un nouveau rendez-vous quand vous le souhaitez.</p>
  <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
  <p style="color:#999;font-size:0.75rem">Le Salon</p>
</body>
</html>`
  return { subject, html }
}
