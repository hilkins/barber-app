import { createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { messageId, status } = body
  if (!messageId || !status) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })

  const normalizedStatus = status === 'delivered' ? 'delivered' : 'failed'
  const admin = createAdminClient()
  await admin.from('sms_logs')
    .update({ status: normalizedStatus, updated_at: new Date().toISOString() })
    .eq('message_id', messageId)

  return NextResponse.json({ received: true })
}
