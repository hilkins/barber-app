import { createClient } from '@supabase/supabase-js'

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function seed() {
  // Salon
  const { data: salon } = await admin.from('salons').insert({
    name: 'Le Salon Test',
    address: '1 rue de la Paix, Paris',
    phone: '0123456789',
    opening_hours: {
      monday: { open: '09:00', close: '18:00' },
      tuesday: { open: '09:00', close: '18:00' },
    },
    cancellation_window_hours: 24,
  }).select().single()

  // Test client user (must match auth.users)
  const { data: clientUser } = await admin.auth.admin.createUser({
    email: 'testclient@e2e.test',
    password: 'testpassword123',
    email_confirm: true,
  })

  if (clientUser.user) {
    await admin.from('users').insert({
      id: clientUser.user.id,
      email: 'testclient@e2e.test',
      full_name: 'Client Test',
      roles: ['client'],
      sms_opt_in: false,
    })
  }

  // Barber user
  const { data: barberAuthUser } = await admin.auth.admin.createUser({
    email: 'testbarber@e2e.test',
    password: 'testpassword123',
    email_confirm: true,
  })

  let barberId: string | undefined
  if (barberAuthUser.user && salon) {
    await admin.from('users').insert({
      id: barberAuthUser.user.id,
      email: 'testbarber@e2e.test',
      full_name: 'Barber Test',
      roles: ['barber'],
      sms_opt_in: false,
    })

    const { data: barber } = await admin.from('barbers').insert({
      user_id: barberAuthUser.user.id,
      salon_id: salon.id,
      bio: 'Coiffeur expert',
      is_active: true,
    }).select().single()
    barberId = barber?.id

    // Availability: Monday 09:00-18:00
    await admin.from('availabilities').insert({
      barber_id: barber?.id,
      day_of_week: 1,
      start_time: '09:00',
      end_time: '18:00',
    })

    // Service
    const { data: service } = await admin.from('services').insert({
      salon_id: salon.id,
      name: 'Coupe Homme',
      duration_min: 30,
      price_cents: 2500,
      is_active: true,
    }).select().single()

    await admin.from('barber_services').insert({
      barber_id: barber?.id,
      service_id: service?.id,
    })
  }

  return { salonId: salon?.id, barberId }
}

export async function cleanup() {
  // Delete test users (cascades to related data)
  const { data: users } = await admin.from('users')
    .select('id')
    .in('email', ['testclient@e2e.test', 'testbarber@e2e.test'])

  for (const u of users ?? []) {
    await admin.auth.admin.deleteUser(u.id)
  }
}
