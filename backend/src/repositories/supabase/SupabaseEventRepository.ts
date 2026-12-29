import type {
  CampusEventRecord,
  EventFilter,
  EventLifecycleStatus,
} from '../../types/repositories.js';
import type { EventRepository } from '../interfaces/EventRepository.js';
import type {
  QueryParamValue,
  SupabaseRestClient,
} from './supabaseRestClient.js';

interface EventRow {
  event_id: string;
  name: string;
  description: string;
  category: string;
  department: string;
  venue: string;
  start_datetime: string;
  end_datetime: string;
  registration_deadline: string | null;
  registration_url: string | null;
  is_mock_demo_data: boolean;
  created_at: string;
  updated_at: string;
}

function mapRowToRecord(row: EventRow): CampusEventRecord {
  return {
    eventId: row.event_id,
    name: row.name,
    description: row.description,
    category: row.category,
    department: row.department,
    venue: row.venue,
    startDateTime: row.start_datetime,
    endDateTime: row.end_datetime,
    ...(row.registration_deadline
      ? { registrationDeadline: row.registration_deadline }
      : {}),
    ...(row.registration_url ? { registrationUrl: row.registration_url } : {}),
    isMockDemoData: row.is_mock_demo_data,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseEventRepository implements EventRepository {
  private readonly client: SupabaseRestClient;

  constructor(client: SupabaseRestClient) {
    this.client = client;
  }

  public getEventStatus(
    event: CampusEventRecord,
    referenceTime: string = new Date().toISOString(),
  ): EventLifecycleStatus {
    const refMs = Date.parse(referenceTime);
    const startMs = Date.parse(event.startDateTime);
    const endMs = Date.parse(event.endDateTime);

    if (refMs < startMs) {
      return 'upcoming';
    }
    if (refMs <= endMs) {
      return 'ongoing';
    }
    return 'completed';
  }

  public async listEvents(
    filter: EventFilter = {},
  ): Promise<CampusEventRecord[]> {
    const query: Record<string, QueryParamValue> = {
      order: 'start_datetime.asc',
    };
    if (filter.category) {
      query.category = `ilike.${filter.category}`;
    }
    if (filter.department) {
      query.department = `ilike.${filter.department}`;
    }
    if (filter.fromDate) {
      query.start_datetime = `gte.${filter.fromDate}`;
    }

    const rows = await this.client.select<EventRow>('campus_events', query);
    const refTime = filter.referenceTime ?? new Date().toISOString();
    const toMs = filter.toDate ? Date.parse(filter.toDate) : undefined;

    return rows.map(mapRowToRecord).filter((event) => {
      if (
        filter.status &&
        this.getEventStatus(event, refTime) !== filter.status
      ) {
        return false;
      }
      if (toMs !== undefined && Date.parse(event.startDateTime) > toMs) {
        return false;
      }
      return true;
    });
  }

  public async getEventById(
    eventId: string,
  ): Promise<CampusEventRecord | null> {
    const rows = await this.client.select<EventRow>('campus_events', {
      event_id: `eq.${eventId.trim()}`,
      limit: 1,
    });
    return rows[0] ? mapRowToRecord(rows[0]) : null;
  }
}
