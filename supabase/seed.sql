-- =============================================================
-- Seed data for local development
-- =============================================================

do $$
declare
  v_salon      uuid := 'c4ae21c0-4f73-462d-88c2-2f86f186a710';

  owner_auth   uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  barber1_auth uuid := 'aaaaaaaa-0000-0000-0000-000000000002';
  barber2_auth uuid := 'aaaaaaaa-0000-0000-0000-000000000003';
  client1_auth uuid := 'aaaaaaaa-0000-0000-0000-000000000004';
  client2_auth uuid := 'aaaaaaaa-0000-0000-0000-000000000005';
  client3_auth uuid := 'aaaaaaaa-0000-0000-0000-000000000006';

  barber1_id   uuid;
  barber2_id   uuid;

  svc_coupe    uuid;
  svc_barbe    uuid;
  svc_combo    uuid;
  svc_coloring uuid;

  bk1 uuid; bk2 uuid; bk3 uuid; bk4 uuid; bk5 uuid;
  bk6 uuid; bk7 uuid; bk8 uuid; bk9 uuid;

  lc1 uuid; lc2 uuid; lc3 uuid;
begin

  -- 1. Auth users
  -- All token fields must be '' (not NULL) for GoTrue to work correctly
  insert into auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
    role, aud, is_super_admin,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values
    (owner_auth,   '00000000-0000-0000-0000-000000000000', 'owner@salon.local',   crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Mohammed Karim"}',   'authenticated', 'authenticated', false, '', '', '', ''),
    (barber1_auth, '00000000-0000-0000-0000-000000000000', 'karim@salon.local',   crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Karim Mansour"}',    'authenticated', 'authenticated', false, '', '', '', ''),
    (barber2_auth, '00000000-0000-0000-0000-000000000000', 'youssef@salon.local', crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Youssef Belkacem"}', 'authenticated', 'authenticated', false, '', '', '', ''),
    (client1_auth, '00000000-0000-0000-0000-000000000000', 'thomas@example.com',  crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Thomas Dupont"}',    'authenticated', 'authenticated', false, '', '', '', ''),
    (client2_auth, '00000000-0000-0000-0000-000000000000', 'marie@example.com',   crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Marie Leclerc"}',    'authenticated', 'authenticated', false, '', '', '', ''),
    (client3_auth, '00000000-0000-0000-0000-000000000000', 'alex@example.com',    crypt('password123', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Alexandre Martin"}', 'authenticated', 'authenticated', false, '', '', '', '')
  on conflict (id) do nothing;

  -- 2. Public users
  insert into public.users (id, email, full_name, phone, roles, sms_opt_in)
  values
    (owner_auth,   'owner@salon.local',   'Mohammed Karim',   '+33 6 11 22 33 44', '{"owner","barber"}', true),
    (barber1_auth, 'karim@salon.local',   'Karim Mansour',    '+33 6 55 66 77 88', '{"barber"}',         false),
    (barber2_auth, 'youssef@salon.local', 'Youssef Belkacem', '+33 6 99 00 11 22', '{"barber"}',         false),
    (client1_auth, 'thomas@example.com',  'Thomas Dupont',    '+33 6 33 44 55 66', '{"client"}',         true),
    (client2_auth, 'marie@example.com',   'Marie Leclerc',    '+33 6 77 88 99 00', '{"client"}',         false),
    (client3_auth, 'alex@example.com',    'Alexandre Martin', '+33 6 22 33 44 55', '{"client"}',         true)
  on conflict (id) do nothing;

  -- 3. Update salon with owner
  update public.salons set owner_id = owner_auth where id = v_salon;

  -- 4. Services
  insert into public.services (id, salon_id, name, duration_min, price_cents, is_active)
  values
    (uuid_generate_v4(), v_salon, 'Coupe homme',    30, 2500, true),
    (uuid_generate_v4(), v_salon, 'Taille de barbe',20, 1500, true),
    (uuid_generate_v4(), v_salon, 'Coupe + Barbe',  45, 3500, true),
    (uuid_generate_v4(), v_salon, 'Coloration',     60, 5000, true)
  on conflict do nothing;

  select s.id into svc_coupe    from public.services s where s.salon_id = v_salon and s.name = 'Coupe homme'     limit 1;
  select s.id into svc_barbe    from public.services s where s.salon_id = v_salon and s.name = 'Taille de barbe' limit 1;
  select s.id into svc_combo    from public.services s where s.salon_id = v_salon and s.name = 'Coupe + Barbe'   limit 1;
  select s.id into svc_coloring from public.services s where s.salon_id = v_salon and s.name = 'Coloration'      limit 1;

  -- 5. Barbers
  insert into public.barbers (id, user_id, salon_id, bio, is_active)
  values
    (uuid_generate_v4(), barber1_auth, v_salon,
     'Spécialiste coupe classique et dégradé américain. 8 ans d''expérience.', true),
    (uuid_generate_v4(), barber2_auth, v_salon,
     'Expert barbe et rasage traditionnel. Maître dans les coupes tendance.', true)
  on conflict do nothing;

  select b.id into barber1_id from public.barbers b where b.user_id = barber1_auth limit 1;
  select b.id into barber2_id from public.barbers b where b.user_id = barber2_auth limit 1;

  -- 6. Barber ↔ Services
  insert into public.barber_services (barber_id, service_id)
  values
    (barber1_id, svc_coupe),
    (barber1_id, svc_barbe),
    (barber1_id, svc_combo),
    (barber2_id, svc_coupe),
    (barber2_id, svc_barbe),
    (barber2_id, svc_combo),
    (barber2_id, svc_coloring)
  on conflict do nothing;

  -- 7. Availabilities
  -- Karim: Mon–Sat (1=Mon … 6=Sat)
  insert into public.availabilities (barber_id, day_of_week, start_time, end_time)
  values
    (barber1_id, 1, '09:00', '19:00'),
    (barber1_id, 2, '09:00', '19:00'),
    (barber1_id, 3, '09:00', '19:00'),
    (barber1_id, 4, '09:00', '19:00'),
    (barber1_id, 5, '09:00', '19:00'),
    (barber1_id, 6, '10:00', '18:00'),
    -- Youssef: Tue–Sat (day off Monday)
    (barber2_id, 2, '10:00', '20:00'),
    (barber2_id, 3, '10:00', '20:00'),
    (barber2_id, 4, '10:00', '20:00'),
    (barber2_id, 5, '10:00', '20:00'),
    (barber2_id, 6, '10:00', '18:00')
  on conflict do nothing;

  -- Karim off in 5 days
  insert into public.availability_exceptions (barber_id, date, unavailable_all_day, note)
  values (barber1_id, current_date + 5, true, 'Congé')
  on conflict do nothing;

  -- 8. Loyalty rewards
  insert into public.loyalty_rewards (salon_id, stamps_required, reward_description, is_active)
  values
    (v_salon, 10, '1 coupe offerte', true),
    (v_salon, 5,  '20% de réduction sur votre prochaine visite', true)
  on conflict do nothing;

  -- 9. Past bookings
  bk1 := uuid_generate_v4(); bk2 := uuid_generate_v4(); bk3 := uuid_generate_v4();
  bk4 := uuid_generate_v4(); bk5 := uuid_generate_v4(); bk6 := uuid_generate_v4();

  insert into public.bookings (id, salon_id, client_id, barber_id, service_id,
      start_at, end_at, status, sms_reminder_sent)
  values
    (bk1, v_salon, client1_auth, barber1_id, svc_coupe,
     now() - interval '30 days' + time '10:00', now() - interval '30 days' + time '10:30',
     'completed', true),
    (bk2, v_salon, client1_auth, barber1_id, svc_combo,
     now() - interval '14 days' + time '11:00', now() - interval '14 days' + time '11:45',
     'completed', true),
    (bk3, v_salon, client1_auth, barber1_id, svc_barbe,
     now() - interval '5 days'  + time '14:00', now() - interval '5 days'  + time '14:20',
     'completed', false),
    (bk4, v_salon, client2_auth, barber2_id, svc_coloring,
     now() - interval '20 days' + time '15:00', now() - interval '20 days' + time '16:00',
     'completed', true),
    (bk5, v_salon, client2_auth, barber2_id, svc_coupe,
     now() - interval '7 days'  + time '16:00', now() - interval '7 days'  + time '16:30',
     'no_show', false)
  on conflict do nothing;

  insert into public.bookings (id, salon_id, client_id, barber_id, service_id,
      start_at, end_at, status, cancellation_reason, cancelled_by)
  values
    (bk6, v_salon, client3_auth, barber1_id, svc_coupe,
     now() - interval '10 days' + time '09:00', now() - interval '10 days' + time '09:30',
     'cancelled', 'Client indisponible', client3_auth)
  on conflict do nothing;

  -- 10. Upcoming bookings
  bk7 := uuid_generate_v4(); bk8 := uuid_generate_v4(); bk9 := uuid_generate_v4();

  insert into public.bookings (id, salon_id, client_id, barber_id, service_id,
      start_at, end_at, status)
  values
    (bk7, v_salon, client1_auth, barber1_id, svc_coupe,
     (current_date + 1)::timestamptz + time '10:00',
     (current_date + 1)::timestamptz + time '10:30', 'confirmed'),
    (bk8, v_salon, client2_auth, barber2_id, svc_combo,
     (current_date + 3)::timestamptz + time '14:00',
     (current_date + 3)::timestamptz + time '14:45', 'confirmed'),
    (bk9, v_salon, client3_auth, barber1_id, svc_barbe,
     (current_date + 7)::timestamptz + time '11:00',
     (current_date + 7)::timestamptz + time '11:20', 'pending')
  on conflict do nothing;

  -- 11. Loyalty cards & stamps
  lc1 := uuid_generate_v4(); lc2 := uuid_generate_v4(); lc3 := uuid_generate_v4();

  insert into public.loyalty_cards (id, client_id, salon_id, stamp_count, total_visits)
  values
    (lc1, client1_auth, v_salon, 3, 3),
    (lc2, client2_auth, v_salon, 1, 2),
    (lc3, client3_auth, v_salon, 0, 0)
  on conflict (client_id, salon_id) do nothing;

  insert into public.loyalty_stamp_events (booking_id, loyalty_card_id)
  values (bk1, lc1), (bk2, lc1), (bk3, lc1), (bk4, lc2)
  on conflict (booking_id) do nothing;

end $$;
