-- Made-up readings for the local database only (`pnpm dev:local`).
-- Times are relative to the day this runs. Days are skipped on purpose, as people do.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email,
  extensions.crypt('local-only', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111', 'demo@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'empty@example.com')
) as accounts (id, email);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from auth.users;

-- Below, each time is a time of day in Sao Paulo some days ago, but never in the future.

insert into public.blood_pressure_readings (user_id, systolic_pressure, diastolic_pressure, notes, recorded_at)
select '11111111-1111-4111-8111-111111111111', systolic, diastolic, notes, least(
    ((now() at time zone 'America/Sao_Paulo')::date - days_ago + time_of_day::time) at time zone 'America/Sao_Paulo',
    now() - interval '5 minutes'
  )
from (values
  -- Last 7 days, with 2 days skipped
  (0, '07:20', 124, 78, null),
  (1, '07:35', 127, 79, null),
  (1, '21:10', 133, 84, 'After dinner'),
  (2, '07:15', 122, 77, null),
  (5, '08:40', 131, 83, 'Slept badly'),
  (6, '07:30', 126, 78, null),
  -- Last 30 days, with a week skipped
  (8, '07:25', 129, 79, null),
  (9, '07:40', 134, 85, null),
  (10, '22:05', 142, 91, 'Stressful day at work'),
  (18, '09:10', 138, 88, 'First one after the trip'),
  (19, '07:30', 135, 86, null),
  (19, '20:45', 131, 82, 'After a walk'),
  (21, '07:20', 128, 79, null),
  (22, '07:50', 132, 84, null),
  (25, '10:15', 136, 87, null),
  (26, '07:30', 130, 81, null),
  (29, '07:45', 139, 88, null),
  -- Last 90 days, with 11 and 8 days skipped
  (31, '07:30', 137, 86, null),
  (33, '07:20', 141, 90, null),
  (34, '21:30', 146, 93, 'Headache'),
  (34, '22:00', 139, 88, 'Second try, after resting'),
  (38, '08:05', 138, 87, null),
  (39, '07:30', 134, 85, null),
  (40, '07:35', 140, 89, null),
  (41, '07:15', 136, 86, null),
  (44, '11:20', 143, 91, null),
  (56, '08:30', 147, 94, 'Started measuring again'),
  (57, '07:30', 144, 92, null),
  (60, '07:40', 141, 90, null),
  (61, '07:25', 145, 91, null),
  (62, '21:15', 151, 96, 'Coffee an hour before'),
  (66, '09:30', 142, 89, null),
  (67, '07:30', 139, 88, null),
  (70, '07:50', 146, 93, null),
  (71, '07:30', 143, 90, null),
  (72, '07:20', 148, 95, null),
  (74, '20:10', 144, 92, null),
  (83, '08:00', 149, 94, null),
  (84, '07:30', 152, 97, null),
  (86, '07:45', 147, 93, null),
  (88, '07:30', 150, 95, 'New monitor'),
  -- Older, only in "All"
  (97, '08:15', 148, 94, null),
  (101, '07:30', 153, 98, null),
  (110, '09:00', 151, 96, 'Appointment with the doctor'),
  (124, '07:30', 149, 95, null)
) as readings (days_ago, time_of_day, systolic, diastolic, notes);

insert into public.weight_readings (user_id, weight, notes, recorded_at)
select '11111111-1111-4111-8111-111111111111', weight, notes, least(
    ((now() at time zone 'America/Sao_Paulo')::date - days_ago + time_of_day::time) at time zone 'America/Sao_Paulo',
    now() - interval '5 minutes'
  )
from (values
  (1, '07:05', 78.40, null),
  (4, '07:10', 78.75, null),
  (8, '07:00', 78.60, null),
  (20, '08:30', 79.90, 'Back from the trip'),
  (27, '07:05', 79.35, null),
  (33, '07:10', 79.60, null),
  (40, '07:00', 80.15, null),
  (47, '07:20', 80.40, null),
  (62, '09:00', 81.20, null),
  (69, '07:05', 80.95, null),
  (76, '07:10', 81.50, 'Started walking'),
  (88, '07:15', 82.10, null),
  (105, '08:00', 82.45, null),
  (119, '07:30', 82.30, null)
) as readings (days_ago, time_of_day, weight, notes);

insert into public.temperature_readings (user_id, temperature, notes, recorded_at)
select '11111111-1111-4111-8111-111111111111', temperature, notes, least(
    ((now() at time zone 'America/Sao_Paulo')::date - days_ago + time_of_day::time) at time zone 'America/Sao_Paulo',
    now() - interval '5 minutes'
  )
from (values
  (3, '19:30', 36.60, null),
  -- A flu
  (12, '08:00', 36.90, 'Feeling better'),
  (13, '21:00', 37.50, null),
  (13, '08:10', 37.80, null),
  (14, '22:30', 38.60, null),
  (14, '15:00', 39.20, 'Took medicine'),
  (14, '07:45', 38.40, null),
  (15, '20:20', 37.90, 'Sore throat'),
  (36, '20:00', 36.40, null),
  (52, '07:30', 36.70, null),
  (77, '18:40', 37.40, 'Tired'),
  (78, '09:00', 37.60, null),
  (115, '20:00', 36.50, null)
) as readings (days_ago, time_of_day, temperature, notes);
