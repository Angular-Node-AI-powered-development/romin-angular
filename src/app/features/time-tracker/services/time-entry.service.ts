import { Injectable, signal } from '@angular/core';
import { TimeEntry } from '../models';
import {
  MOCK_TIME_ENTRIES_API,
  mapTimeEntryApiToApp,
} from '../data/mock-api.data';

export interface AddEntryFormValue {
  description: string;
  projectTask: string;
  feature: string;
  billable: boolean;
  /** Time as "HH:mm" or duration in minutes; contract uses time input. */
  startTime: string;
  endTime: string;
}

@Injectable({ providedIn: 'root' })
export class TimeEntryService {
  /** In-memory entries: seeded from API-shaped mock data (docs/API-Time-Tracker-Nexus.md). */
  private readonly entriesSignal = signal<TimeEntry[]>(
    MOCK_TIME_ENTRIES_API.map(mapTimeEntryApiToApp)
  );

  readonly entries = this.entriesSignal.asReadonly();

  /** Create entry (stub: append to local list; TODO: POST to backend). */
  addEntry(value: AddEntryFormValue, dateIso: string): TimeEntry {
    const start = new Date(`${dateIso}T${value.startTime}`);
    const end = new Date(`${dateIso}T${value.endTime}`);
    const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60_000);
    const entry: TimeEntry = {
      id: crypto.randomUUID(),
      description: value.description,
      projectTask: value.projectTask,
      feature: value.feature,
      billable: value.billable,
      start: start.toISOString(),
      end: end.toISOString(),
      durationMinutes,
    };
    this.entriesSignal.update((list) => [...list, entry]);
    return entry;
  }

  getEntriesForWeek(weekStart: Date): TimeEntry[] {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    return this.entriesSignal().filter((e) => {
      const d = new Date(e.start);
      return d >= weekStart && d < weekEnd;
    });
  }

  getEntry(id: string): TimeEntry | undefined {
    return this.entriesSignal().find((e) => e.id === id);
  }

  /** Update entry after move or resize (Story 3). */
  updateEntry(
    id: string,
    start: string,
    end: string,
    durationMinutes: number
  ): void {
    this.entriesSignal.update((list) =>
      list.map((e) =>
        e.id !== id
          ? e
          : {
              ...e,
              start,
              end,
              durationMinutes,
            }
      )
    );
  }

  /** Update entry from edit form (Story 4): all fields + time range. */
  updateEntryFromForm(
    id: string,
    value: {
      description: string;
      projectTask: string;
      feature: string;
      billable: boolean;
      startTime: string;
      endTime: string;
    }
  ): void {
    const entry = this.entriesSignal().find((e) => e.id === id);
    if (!entry) return;
    const dateIso = entry.start.slice(0, 10);
    const start = new Date(`${dateIso}T${value.startTime}`);
    const end = new Date(`${dateIso}T${value.endTime}`);
    const durationMinutes = Math.round(
      (end.getTime() - start.getTime()) / 60_000
    );
    this.entriesSignal.update((list) =>
      list.map((e) =>
        e.id !== id
          ? e
          : {
              ...e,
              description: value.description,
              projectTask: value.projectTask,
              feature: value.feature,
              billable: value.billable,
              start: start.toISOString(),
              end: end.toISOString(),
              durationMinutes,
            }
      )
    );
  }

  /** Duplicate entry (Story 4): create copy directly. */
  duplicateEntry(id: string): TimeEntry | undefined {
    const entry = this.entriesSignal().find((e) => e.id === id);
    if (!entry) return undefined;
    const copy: TimeEntry = {
      ...entry,
      id: crypto.randomUUID(),
    };
    this.entriesSignal.update((list) => [...list, copy]);
    return copy;
  }

  /** Delete entry (Story 4). */
  deleteEntry(id: string): void {
    this.entriesSignal.update((list) => list.filter((e) => e.id !== id));
  }
}
