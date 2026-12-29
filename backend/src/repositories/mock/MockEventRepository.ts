import type {
  CampusEventRecord,
  EventFilter,
  EventLifecycleStatus,
} from '../../types/repositories.js';
import type { EventRepository } from '../interfaces/EventRepository.js';
import { MOCK_EVENTS } from './fixtures/mockData.js';

export class MockEventRepository implements EventRepository {
  private readonly store = new Map<string, CampusEventRecord>();
  private readonly seedRecords: ReadonlyArray<CampusEventRecord>;

  constructor(seedRecords: ReadonlyArray<CampusEventRecord> = MOCK_EVENTS) {
    this.seedRecords = seedRecords;
    this.reset();
  }

  public reset(): void {
    this.store.clear();
    for (const event of this.seedRecords) {
      this.store.set(event.eventId, structuredClone(event));
    }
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
    const refTime = filter.referenceTime ?? new Date().toISOString();
    const fromMs = filter.fromDate ? Date.parse(filter.fromDate) : undefined;
    const toMs = filter.toDate ? Date.parse(filter.toDate) : undefined;

    const results: CampusEventRecord[] = [];
    for (const event of this.store.values()) {
      if (
        filter.category &&
        event.category.toLowerCase() !== filter.category.toLowerCase()
      ) {
        continue;
      }
      if (
        filter.department &&
        event.department.toLowerCase() !== filter.department.toLowerCase()
      ) {
        continue;
      }
      if (
        filter.status &&
        this.getEventStatus(event, refTime) !== filter.status
      ) {
        continue;
      }
      const startMs = Date.parse(event.startDateTime);
      if (fromMs !== undefined && startMs < fromMs) {
        continue;
      }
      if (toMs !== undefined && startMs > toMs) {
        continue;
      }
      results.push(structuredClone(event));
    }

    return results.sort(
      (a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime),
    );
  }

  public async getEventById(
    eventId: string,
  ): Promise<CampusEventRecord | null> {
    const record = this.store.get(eventId.trim());
    return record ? structuredClone(record) : null;
  }
}
