/** Time entry as per Epic / contracts. */
export interface TimeEntry {
  id: string;
  description: string;
  projectTask: string;
  feature: string;
  billable: boolean;
  /** Start date-time (ISO string). */
  start: string;
  /** End date-time (ISO string) or duration in minutes. */
  end?: string;
  durationMinutes?: number;
}

/** View mode for main content. */
export type ViewMode = 'logged' | 'calendar';
