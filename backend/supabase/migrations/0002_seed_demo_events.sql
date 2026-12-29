-- =============================================================================
-- CampusGenie Stage 08 — Optional Fictional Demo Events Seed
-- Aligned with backend/src/repositories/mock/fixtures/stage07Events.ts
-- and backend/knowledge-base/source/Campus-Events.txt (Northstar Demo).
-- =============================================================================

INSERT INTO public.campus_events (
  event_id,
  name,
  description,
  category,
  department,
  venue,
  start_datetime,
  end_datetime,
  registration_deadline,
  registration_url,
  is_mock_demo_data
) VALUES
  (
    'nit-evt-technova-2026',
    'TechNova — Student Technology Showcase',
    'A student technology showcase with project demonstrations and invited talks. Demo registration closes on 2026-08-17.',
    'Technology',
    'General',
    'Main Auditorium',
    '2026-08-21T04:00:00.000Z',
    '2026-08-21T11:30:00.000Z',
    '2026-08-17T11:30:00.000Z',
    NULL,
    TRUE
  ),
  (
    'nit-evt-literary-2026',
    'Literary Week',
    'Debate, creative writing, poetry reading, and book discussion activities. Sign-up at the Student Affairs desk by 2026-09-05.',
    'Cultural',
    'General',
    'Central Library Seminar Hall',
    '2026-09-09T04:30:00.000Z',
    '2026-09-11T10:30:00.000Z',
    '2026-09-05T11:30:00.000Z',
    NULL,
    TRUE
  ),
  (
    'nit-evt-sports-2026',
    'Annual Sports Day',
    'Inter-department athletics and team games for registered student teams. Team entries close on 2026-09-25.',
    'Sports',
    'General',
    'College Sports Ground',
    '2026-10-03T02:30:00.000Z',
    '2026-10-03T11:00:00.000Z',
    '2026-09-25T11:30:00.000Z',
    NULL,
    TRUE
  ),
  (
    'nit-evt-coding-clinic-2027',
    'Winter Coding Clinic',
    'Hands-on debugging and algorithms session for undergraduate students.',
    'Workshop',
    'CS',
    'Northstar Innovation Lab B2',
    '2027-01-15T10:00:00.000Z',
    '2027-01-15T12:30:00.000Z',
    '2027-01-12T17:00:00.000Z',
    NULL,
    TRUE
  ),
  (
    'nit-evt-bca-project-expo-2027',
    'BCA Mini-Project Preview',
    'Informal peer review session for BCA semester mini-project prototypes.',
    'Workshop',
    'BCA',
    'Computer Applications Lab 1',
    '2027-01-22T05:00:00.000Z',
    '2027-01-22T09:00:00.000Z',
    '2027-01-18T11:30:00.000Z',
    NULL,
    TRUE
  ),
  (
    'nit-evt-bba-case-lab-2027',
    'BBA Case Study Colloquium',
    'Student-led business ethics and strategy case discussion open to BBA batches.',
    'Seminar',
    'BBA',
    'Auditorium Annex',
    '2027-02-04T09:30:00.000Z',
    '2027-02-04T13:00:00.000Z',
    '2027-02-01T11:30:00.000Z',
    NULL,
    TRUE
  )
ON CONFLICT (event_id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  department = EXCLUDED.department,
  venue = EXCLUDED.venue,
  start_datetime = EXCLUDED.start_datetime,
  end_datetime = EXCLUDED.end_datetime,
  registration_deadline = EXCLUDED.registration_deadline,
  registration_url = EXCLUDED.registration_url,
  is_mock_demo_data = EXCLUDED.is_mock_demo_data,
  updated_at = now();
