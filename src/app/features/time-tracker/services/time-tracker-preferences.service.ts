import { Injectable, signal, computed } from '@angular/core';
import { ViewMode } from '../models';
import { MOCK_USER_PREFERENCES_API } from '../data/mock-api.data';

/** Persisted filter and date range (server-side per contract). Stub until backend exists. */
export interface TimeTrackerPreferences {
  viewMode: ViewMode;
  /** ISO date string of the selected day (week is derived). */
  selectedDate: string;
  /** Filter state if any (project, client, task, team). */
  filters?: Record<string, string>;
}

@Injectable({ providedIn: 'root' })
export class TimeTrackerPreferencesService {
  private readonly state = signal<TimeTrackerPreferences>({
    viewMode: 'calendar',
    selectedDate: TimeTrackerPreferencesService.todayIso(),
  });

  constructor() {
    this.load();
  }

  readonly viewMode = computed(() => this.state().viewMode);
  readonly selectedDate = computed(() => this.state().selectedDate);
  readonly filters = computed(() => this.state().filters ?? {});

  setViewMode(mode: ViewMode): void {
    this.state.update((s) => ({ ...s, viewMode: mode }));
    this.persist();
  }

  setSelectedDate(isoDate: string): void {
    this.state.update((s) => ({ ...s, selectedDate: isoDate }));
    this.persist();
  }

  setFilters(filters: Record<string, string>): void {
    this.state.update((s) => ({ ...s, filters }));
    this.persist();
  }

  /** Load preferences: localStorage first, else API-shaped mock (docs/API-Time-Tracker-Nexus.md). */
  load(): void {
    try {
      const raw = localStorage.getItem('time-tracker-preferences');
      if (raw) {
        const parsed = JSON.parse(raw) as TimeTrackerPreferences;
        if (parsed.viewMode && parsed.selectedDate) {
          this.state.set(parsed);
          return;
        }
      }
    } catch {
      // ignore
    }
    const api = MOCK_USER_PREFERENCES_API;
    const dateStart = api.date_range_start ?? TimeTrackerPreferencesService.todayIso();
    this.state.set({
      viewMode: 'calendar',
      selectedDate: dateStart,
      filters: api.filter ?? undefined,
    });
  }

  private persist(): void {
    try {
      localStorage.setItem(
        'time-tracker-preferences',
        JSON.stringify(this.state())
      );
    } catch {
      // ignore
    }
    // TODO: call backend when API exists
  }

  private static todayIso(): string {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  }
}
