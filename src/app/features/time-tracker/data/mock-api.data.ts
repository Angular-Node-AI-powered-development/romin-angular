/**
 * Mock data matching API-Time-Tracker-Nexus.md structure.
 * GET /api/time-entries returns { entries, total_minutes }.
 * GET /api/user-preferences returns { filter?, date_range_start?, date_range_end? }.
 */

/** API shape: one time entry (POST body / GET response item). */
export interface TimeEntryApi {
  id: string;
  description: string;
  project_task: string;
  feature: string;
  billable: boolean;
  start_time: string; // ISO 8601
  end_time: string;   // ISO 8601
}

/** API shape: list response. */
export interface TimeEntriesListApi {
  entries: TimeEntryApi[];
  total_minutes: number;
}

/** API shape: user preferences (GET/PUT). */
export interface UserPreferencesApi {
  filter?: Record<string, string> | null;
  date_range_start?: string | null; // ISO date
  date_range_end?: string | null;   // ISO date
}

function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function timeEntry(
  id: string,
  dateOffset: number,
  startHour: number,
  endHour: number,
  description: string,
  projectTask: string,
  feature: string,
  billable: boolean
): TimeEntryApi {
  const date = isoDate(dateOffset);
  return {
    id,
    description,
    project_task: projectTask,
    feature,
    billable,
    start_time: `${date}T${String(startHour).padStart(2, '0')}:00:00`,
    end_time: `${date}T${String(endHour).padStart(2, '0')}:00:00`,
  };
}

/** Mock time entries: current week and adjacent days, varied projects/features. */
export const MOCK_TIME_ENTRIES_API: TimeEntryApi[] = [
  // Current week – Mon
  timeEntry('mock-1', -3, 9, 11, 'Quick Sync', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-2', -3, 11, 12, 'Standup & planning', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-3', -3, 14, 17, 'API integration', 'Project Beta / Task 2', 'Feature 2', true),
  // Tue
  timeEntry('mock-4', -2, 9, 10, 'Code review', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-5', -2, 10, 12, 'Frontend components', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-6', -2, 13, 15, 'Documentation', 'Project Beta / Task 2', 'Feature 2', false),
  timeEntry('mock-7', -2, 15, 17, 'Bug fixes', 'Project Alpha / Task 1', 'Feature 1', true),
  // Wed (today if today is Wed, else past)
  timeEntry('mock-8', -1, 9, 12, 'Sprint planning', 'Project Beta / Task 2', 'Feature 2', true),
  timeEntry('mock-9', -1, 13, 14, 'Quick Sync', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-10', -1, 14, 17, 'Time Tracker Nexus UI', 'Project Alpha / Task 1', 'Feature 1', true),
  // Today
  timeEntry('mock-11', 0, 9, 10, 'Daily standup', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-12', 0, 10, 12, 'Calendar week view', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-13', 0, 12, 13, 'Lunch break', 'Internal / Admin', 'N/A', false),
  timeEntry('mock-14', 0, 13, 15, 'Add Entry form', 'Project Alpha / Task 1', 'Feature 1', true),
  timeEntry('mock-15', 0, 15, 16, 'Drag & drop blocks', 'Project Alpha / Task 1', 'Feature 1', true),
  // Tomorrow
  timeEntry('mock-16', 1, 9, 11, 'Backend API', 'Project Beta / Task 2', 'Feature 2', true),
  timeEntry('mock-17', 1, 11, 12, 'Testing', 'Project Alpha / Task 1', 'Feature 1', true),
  // Day after
  timeEntry('mock-18', 2, 9, 17, 'Full day workshop', 'Project Beta / Task 2', 'Feature 2', true),
  // Overlapping same day (Epic allows)
  timeEntry('mock-19', 0, 10, 11, 'Quick meeting', 'Project Beta / Task 2', 'Feature 2', false),
  timeEntry('mock-20', -1, 16, 17, 'Follow-up', 'Project Alpha / Task 1', 'Feature 1', true),
];

/** Mock user preferences (API shape). */
export const MOCK_USER_PREFERENCES_API: UserPreferencesApi = {
  filter: { project: 'Project Alpha', client: '' },
  date_range_start: isoDate(0),
  date_range_end: isoDate(6),
};

/** Options for Project : Task dropdown (from mock data). */
export const MOCK_PROJECT_TASKS = [
  'Project Alpha / Task 1',
  'Project Beta / Task 2',
  'Internal / Admin',
] as const;

/** Options for Feature dropdown (from mock data). */
export const MOCK_FEATURES = ['Feature 1', 'Feature 2', 'N/A'] as const;

/** Map API time entry to app model (camelCase + duration_minutes). */
export function mapTimeEntryApiToApp(api: TimeEntryApi): {
  id: string;
  description: string;
  projectTask: string;
  feature: string;
  billable: boolean;
  start: string;
  end: string;
  durationMinutes: number;
} {
  const start = new Date(api.start_time);
  const end = new Date(api.end_time);
  const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  return {
    id: api.id,
    description: api.description,
    projectTask: api.project_task,
    feature: api.feature,
    billable: api.billable,
    start: api.start_time,
    end: api.end_time,
    durationMinutes,
  };
}
