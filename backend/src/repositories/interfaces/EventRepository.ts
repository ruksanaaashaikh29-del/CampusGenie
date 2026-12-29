import type {
  CampusEventRecord,
  EventFilter,
  EventLifecycleStatus,
} from '../../types/repositories.js';

export interface EventRepository {
  listEvents(filter?: EventFilter): Promise<CampusEventRecord[]>;
  getEventById(eventId: string): Promise<CampusEventRecord | null>;
  getEventStatus(
    event: CampusEventRecord,
    referenceTime?: string,
  ): EventLifecycleStatus;
}
