import type { CampusEventRecord } from '../../../types/repositories.js';

const SEED_TIMESTAMP = '2026-07-25T09:00:00.000Z';

/**
 * Fictional Northstar Institute of Technology campus events aligned with
 * `backend/knowledge-base/source/Campus-Events.txt` (`NIT-EVT-2026-01`)
 * plus additional upcoming demo records so Live Campus Events filtering
 * works cleanly across upcoming, ongoing, and completed states.
 */
export const STAGE07_DEMO_EVENTS: ReadonlyArray<CampusEventRecord> = [
  {
    eventId: 'nit-evt-technova-2026',
    name: 'TechNova — Student Technology Showcase',
    description:
      'A student technology showcase with project demonstrations and invited talks. Demo registration closes on 2026-08-17.',
    category: 'Technology',
    department: 'General',
    venue: 'Main Auditorium',
    startDateTime: '2026-08-21T04:00:00.000Z',
    endDateTime: '2026-08-21T11:30:00.000Z',
    registrationDeadline: '2026-08-17T11:30:00.000Z',
    isMockDemoData: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    eventId: 'nit-evt-literary-2026',
    name: 'Literary Week',
    description:
      'Debate, creative writing, poetry reading, and book discussion activities. Sign-up at the Student Affairs desk by 2026-09-05.',
    category: 'Cultural',
    department: 'General',
    venue: 'Central Library Seminar Hall',
    startDateTime: '2026-09-09T04:30:00.000Z',
    endDateTime: '2026-09-11T10:30:00.000Z',
    registrationDeadline: '2026-09-05T11:30:00.000Z',
    isMockDemoData: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    eventId: 'nit-evt-sports-2026',
    name: 'Annual Sports Day',
    description:
      'Inter-department athletics and team games for registered student teams. Team entries close on 2026-09-25.',
    category: 'Sports',
    department: 'General',
    venue: 'College Sports Ground',
    startDateTime: '2026-10-03T02:30:00.000Z',
    endDateTime: '2026-10-03T11:00:00.000Z',
    registrationDeadline: '2026-09-25T11:30:00.000Z',
    isMockDemoData: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    eventId: 'nit-evt-coding-clinic-2027',
    name: 'Winter Coding Clinic',
    description:
      'Hands-on debugging and algorithms session for undergraduate students.',
    category: 'Workshop',
    department: 'CS',
    venue: 'Northstar Innovation Lab B2',
    startDateTime: '2027-01-15T10:00:00.000Z',
    endDateTime: '2027-01-15T12:30:00.000Z',
    registrationDeadline: '2027-01-12T17:00:00.000Z',
    isMockDemoData: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    eventId: 'nit-evt-bca-project-expo-2027',
    name: 'BCA Mini-Project Preview',
    description:
      'Informal peer review session for BCA semester mini-project prototypes.',
    category: 'Workshop',
    department: 'BCA',
    venue: 'Computer Applications Lab 1',
    startDateTime: '2027-01-22T05:00:00.000Z',
    endDateTime: '2027-01-22T09:00:00.000Z',
    registrationDeadline: '2027-01-18T11:30:00.000Z',
    isMockDemoData: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    eventId: 'nit-evt-bba-case-lab-2027',
    name: 'BBA Case Study Colloquium',
    description:
      'Student-led business ethics and strategy case discussion open to BBA batches.',
    category: 'Seminar',
    department: 'BBA',
    venue: 'Auditorium Annex',
    startDateTime: '2027-02-04T09:30:00.000Z',
    endDateTime: '2027-02-04T13:00:00.000Z',
    registrationDeadline: '2027-02-01T11:30:00.000Z',
    isMockDemoData: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];
