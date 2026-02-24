import { Component, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TimeEntry } from '../../models';

@Component({
  selector: 'app-entry-detail-modal',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './entry-detail-modal.component.html',
  styleUrl: './entry-detail-modal.component.scss',
})
export class EntryDetailModalComponent {
  readonly open = input<boolean>(false);
  readonly entry = input<TimeEntry | null>(null);

  readonly close = output<void>();
  readonly edit = output<TimeEntry>();
  readonly duplicate = output<TimeEntry>();
  readonly delete = output<TimeEntry>();

  readonly menuOpen = signal(false);

  onBackdropClick(): void {
    this.close.emit();
  }

  onEdit(): void {
    this.menuOpen.set(false);
    const e = this.entry();
    if (e) this.edit.emit(e);
  }

  onDuplicate(): void {
    this.menuOpen.set(false);
    const e = this.entry();
    if (e) this.duplicate.emit(e);
  }

  onDeleteEntry(): void {
    this.menuOpen.set(false);
    const e = this.entry();
    if (e) this.delete.emit(e);
  }

  toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  formatTimeRange(entry: TimeEntry): string {
    const start = new Date(entry.start);
    const end = entry.end ? new Date(entry.end) : new Date(start.getTime() + (entry.durationMinutes ?? 0) * 60_000);
    return `${this.fmt(start)} – ${this.fmt(end)}`;
  }

  private fmt(d: Date): string {
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  }
}
