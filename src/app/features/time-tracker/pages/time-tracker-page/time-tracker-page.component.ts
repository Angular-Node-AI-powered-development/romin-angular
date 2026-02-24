import { Component, inject, computed, signal } from '@angular/core';
import { DatePipe, SlicePipe } from '@angular/common';
import { TimeTrackerPreferencesService } from '../../services/time-tracker-preferences.service';
import { TimeEntryService } from '../../services/time-entry.service';
import { AddEntryModalComponent, AddEntryFormModel } from '../../components/add-entry-modal/add-entry-modal.component';
import {
  WeekCalendarComponent,
  EntryMoveEvent,
  EntryResizeEvent,
  DrawCompleteEvent,
} from '../../components/week-calendar/week-calendar.component';
import { EntryDetailModalComponent } from '../../components/entry-detail-modal/entry-detail-modal.component';
import { EditEntryModalComponent, EditEntryFormModel } from '../../components/edit-entry-modal/edit-entry-modal.component';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog.component';
import { ViewMode, TimeEntry } from '../../models';
import { MOCK_PROJECT_TASKS } from '../../data/mock-api.data';

@Component({
  selector: 'app-time-tracker-page',
  standalone: true,
  imports: [
    DatePipe,
    SlicePipe,
    AddEntryModalComponent,
    WeekCalendarComponent,
    EntryDetailModalComponent,
    EditEntryModalComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './time-tracker-page.component.html',
  styleUrl: './time-tracker-page.component.scss',
})
export class TimeTrackerPageComponent {
  private readonly preferences = inject(TimeTrackerPreferencesService);
  private readonly timeEntryService = inject(TimeEntryService);

  readonly viewMode = this.preferences.viewMode;
  readonly selectedDate = this.preferences.selectedDate;

  /** Open Add Entry modal (Story 2: click anywhere in calendar or + opens form). */
  readonly showAddEntry = signal(false);
  /** Prefill for Add Entry when opened from draw-to-create (Story 3). */
  readonly addEntryPrefill = signal<{
    dateIso: string;
    startTime: string;
    endTime: string;
  } | null>(null);

  /** Story 4: entry detail pop-up. */
  readonly selectedEntryForDetail = signal<TimeEntry | null>(null);
  readonly showDetailModal = signal(false);
  readonly showEditModal = signal(false);
  readonly entryToEdit = signal<TimeEntry | null>(null);
  readonly showConfirmDelete = signal(false);
  readonly entryToDelete = signal<TimeEntry | null>(null);

  /** Week's log total for displayed week (from entries in range). */
  readonly weeksLogTotal = computed(() => this.formatHours(this.weekEntries().reduce((s, e) => s + (e.durationMinutes ?? 0), 0)));

  /** Day/Week hours for selected day (from mock/API). */
  readonly dayWeekHours = computed(() => {
    const dayStart = new Date(this.selectedDate() + 'T00:00:00');
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const entries = this.timeEntryService.entries().filter((e) => {
      const t = new Date(e.start).getTime();
      return t >= dayStart.getTime() && t < dayEnd.getTime();
    });
    return this.formatHours(entries.reduce((s, e) => s + (e.durationMinutes ?? 0), 0));
  });

  /** Total hours for list view (same as week's log). */
  readonly listTotalHours = computed(() => this.weeksLogTotal());

  readonly projectTaskOptions = MOCK_PROJECT_TASKS;

  /** Entries for the displayed week (for calendar/list display). */
  readonly weekEntries = computed(() =>
    this.timeEntryService.getEntriesForWeek(this.weekStart())
  );

  /** Entries sorted by start time for Logged list view. */
  readonly listEntriesSorted = computed(() =>
    [...this.weekEntries()].sort(
      (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
    )
  );

  /** Selected date as Date for formatting. */
  readonly selectedDateObj = computed(() => new Date(this.selectedDate() + 'T12:00:00'));

  /** Start of week (Sunday) for the selected date. */
  readonly weekStart = computed(() => {
    const d = new Date(this.selectedDate() + 'T12:00:00');
    const day = d.getDay();
    const diff = d.getDate() - day;
    const sun = new Date(d);
    sun.setDate(diff);
    return sun;
  });

  /** Seven day objects for the week (Sun–Sat). */
  readonly weekDays = computed(() => {
    const start = this.weekStart();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  });

  /** Whether a day is the selected day. */
  isSelected(day: Date): boolean {
    return this.selectedDate() === day.toISOString().slice(0, 10);
  }

  /** Whether a day is today. */
  isToday(day: Date): boolean {
    const today = new Date();
    return (
      day.getDate() === today.getDate() &&
      day.getMonth() === today.getMonth() &&
      day.getFullYear() === today.getFullYear()
    );
  }

  setViewMode(mode: ViewMode): void {
    this.preferences.setViewMode(mode);
  }

  selectDay(day: Date): void {
    this.preferences.setSelectedDate(day.toISOString().slice(0, 10));
  }

  prevWeek(): void {
    const d = new Date(this.selectedDate() + 'T12:00:00');
    d.setDate(d.getDate() - 7);
    this.preferences.setSelectedDate(d.toISOString().slice(0, 10));
  }

  nextWeek(): void {
    const d = new Date(this.selectedDate() + 'T12:00:00');
    d.setDate(d.getDate() + 7);
    this.preferences.setSelectedDate(d.toISOString().slice(0, 10));
  }

  onDatePickerChange(isoDate: string): void {
    this.preferences.setSelectedDate(isoDate);
  }

  openAddEntry(): void {
    this.addEntryPrefill.set(null);
    this.showAddEntry.set(true);
  }

  closeAddEntry(): void {
    this.showAddEntry.set(false);
    this.addEntryPrefill.set(null);
  }

  onAddEntrySaved(value: AddEntryFormModel): void {
    const prefill = this.addEntryPrefill();
    const dateIso = prefill?.dateIso ?? this.selectedDate();
    this.timeEntryService.addEntry(
      {
        description: value.description,
        projectTask: value.projectTask,
        feature: value.feature,
        billable: value.billable,
        startTime: value.startTime,
        endTime: value.endTime,
      },
      dateIso
    );
    this.showAddEntry.set(false);
    this.addEntryPrefill.set(null);
  }

  onEntryMoved(ev: EntryMoveEvent): void {
    const entry = this.timeEntryService.getEntry(ev.entryId);
    if (!entry) return;
    const start = new Date(`${ev.newDateIso}T${ev.newStartTime}`);
    const end = new Date(`${ev.newDateIso}T${ev.newEndTime}`);
    const durationMinutes = Math.round(
      (end.getTime() - start.getTime()) / 60_000
    );
    this.timeEntryService.updateEntry(
      ev.entryId,
      start.toISOString(),
      end.toISOString(),
      durationMinutes
    );
  }

  onEntryResized(ev: EntryResizeEvent): void {
    this.timeEntryService.updateEntry(
      ev.entryId,
      ev.newStart,
      ev.newEnd,
      ev.durationMinutes
    );
  }

  onDrawComplete(ev: DrawCompleteEvent): void {
    this.addEntryPrefill.set({
      dateIso: ev.dateIso,
      startTime: ev.startTime,
      endTime: ev.endTime,
    });
    this.showAddEntry.set(true);
  }

  onEntryClicked(entryId: string): void {
    const entry = this.timeEntryService.getEntry(entryId);
    if (entry) {
      this.selectedEntryForDetail.set(entry);
      this.showDetailModal.set(true);
    }
  }

  onListDelete(entry: TimeEntry): void {
    this.entryToDelete.set(entry);
    this.showConfirmDelete.set(true);
  }

  private formatHours(totalMinutes: number): string {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h}:${m.toString().padStart(2, '0')}`;
  }

  closeDetailModal(): void {
    this.showDetailModal.set(false);
    this.selectedEntryForDetail.set(null);
  }

  onDetailEdit(entry: TimeEntry): void {
    this.showDetailModal.set(false);
    this.entryToEdit.set(entry);
    this.showEditModal.set(true);
  }

  onDetailDuplicate(entry: TimeEntry): void {
    this.timeEntryService.duplicateEntry(entry.id);
    this.closeDetailModal();
  }

  onDetailDelete(entry: TimeEntry): void {
    this.entryToDelete.set(entry);
    this.showConfirmDelete.set(true);
  }

  closeEditModal(): void {
    this.showEditModal.set(false);
    this.entryToEdit.set(null);
  }

  onEditSave(payload: { entryId: string; value: EditEntryFormModel }): void {
    this.timeEntryService.updateEntryFromForm(payload.entryId, payload.value);
    this.closeEditModal();
  }

  onEditDelete(entryId: string): void {
    const entry = this.timeEntryService.getEntry(entryId);
    if (entry) {
      this.showEditModal.set(false);
      this.entryToEdit.set(null);
      this.entryToDelete.set(entry);
      this.showConfirmDelete.set(true);
    }
  }

  onConfirmDelete(): void {
    const entry = this.entryToDelete();
    if (entry) {
      this.timeEntryService.deleteEntry(entry.id);
    }
    this.showConfirmDelete.set(false);
    this.entryToDelete.set(null);
    this.closeDetailModal();
  }

  onCancelConfirm(): void {
    this.showConfirmDelete.set(false);
    this.entryToDelete.set(null);
  }
}
