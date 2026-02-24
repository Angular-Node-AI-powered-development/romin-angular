import {
  Component,
  input,
  output,
  signal,
  computed,
  effect,
  ElementRef,
  viewChild,
  AfterViewInit,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { TimeEntry } from '../../models';

const HOUR_START = 9;
const HOUR_END = 17;
const SLOT_MINUTES = 30;
const ROW_HEIGHT_PX = 32;
const HEADER_HEIGHT_PX = 40;

export interface EntryMoveEvent {
  entryId: string;
  newDateIso: string;
  newStartTime: string;
  newEndTime: string;
}

export interface EntryResizeEvent {
  entryId: string;
  newStart: string;
  newEnd: string;
  durationMinutes: number;
}

export interface DrawCompleteEvent {
  dateIso: string;
  startTime: string;
  endTime: string;
}

@Component({
  selector: 'app-week-calendar',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './week-calendar.component.html',
  styleUrl: './week-calendar.component.scss',
})
export class WeekCalendarComponent implements AfterViewInit {
  readonly HEADER_HEIGHT_PX = HEADER_HEIGHT_PX;
  private readonly gridEl = viewChild<ElementRef<HTMLElement>>('grid');

  readonly weekStart = input.required<Date>();
  readonly entries = input.required<TimeEntry[]>();

  readonly entryMoved = output<EntryMoveEvent>();
  readonly entryResized = output<EntryResizeEvent>();
  readonly drawComplete = output<DrawCompleteEvent>();
  readonly entryClicked = output<string>();

  readonly weekDays = computed(() => {
    const start = this.weekStart();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  });

  readonly timeSlots = computed(() => {
    const slots: string[] = [];
    for (let h = HOUR_START; h < HOUR_END; h++) {
      slots.push(`${h.toString().padStart(2, '0')}:00`);
      slots.push(`${h.toString().padStart(2, '0')}:30`);
    }
    return slots;
  });

  readonly totalRows = computed(
    () => ((HOUR_END - HOUR_START) * 60) / SLOT_MINUTES
  );

  readonly currentTimeOffset = computed(() => {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const startMins = HOUR_START * 60;
    const endMins = HOUR_END * 60;
    if (mins < startMins || mins >= endMins) return null;
    return ((mins - startMins) / (endMins - startMins)) * (this.totalRows() * ROW_HEIGHT_PX);
  });

  /** Block layout for each entry: { entry, dayIndex, topPx, heightPx, leftPct, widthPct }. */
  readonly blockLayouts = computed(() => {
    const weekStart = this.weekStart();
    const list = this.entries();
    const startMins = HOUR_START * 60;
    const totalMins = (HOUR_END - HOUR_START) * 60;
    return list.map((entry) => {
      const start = new Date(entry.start);
      const dayIndex =
        Math.round(
          (start.getTime() - weekStart.getTime()) / (24 * 60 * 60 * 1000)
        ) || 0;
      const clampedDay = Math.max(0, Math.min(6, dayIndex));
      const entryStartMins =
        start.getHours() * 60 + start.getMinutes() - startMins;
      const duration = entry.durationMinutes ?? 60;
      const topPx = Math.max(
        0,
        (entryStartMins / totalMins) * this.totalRows() * ROW_HEIGHT_PX
      );
      const heightPx = Math.max(
        ROW_HEIGHT_PX / 2,
        (duration / totalMins) * this.totalRows() * ROW_HEIGHT_PX
      );
      return {
        entry,
        dayIndex: clampedDay,
        topPx,
        heightPx,
        leftPct: (clampedDay / 7) * 100,
        widthPct: 100 / 7 - 1,
      };
    });
  });

  readonly dragState = signal<{
    entryId: string;
    dayIndex: number;
    offsetY: number;
  } | null>(null);
  readonly dropTarget = signal<{ dayIndex: number; slotIndex: number } | null>(
    null
  );
  readonly drawState = signal<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);
  readonly resizeState = signal<{
    entryId: string;
    edge: 'top' | 'bottom';
    startY: number;
    startStartMins: number;
    startEndMins: number;
  } | null>(null);

  ngAfterViewInit(): void {
    effect(() => {
      const grid = this.gridEl()?.nativeElement;
      if (!grid) return;
      const onPointerMove = (e: PointerEvent) => this.onGridPointerMove(e);
      const onPointerUp = (e: PointerEvent) => this.onGridPointerUp(e);
      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
      return () => {
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
      };
    });
  }

  onBlockPointerDown(e: PointerEvent, entryId: string): void {
    e.preventDefault();
    e.stopPropagation();
    if (this.resizeState()) return;
    const block = (e.target as HTMLElement).closest('.week-block');
    if (!block) return;
    const rect = block.getBoundingClientRect();
    const dayIndex = Math.floor(
      ((e.clientX - rect.left) / rect.width) * 7
    );
    this.dragState.set({
      entryId,
      dayIndex: Math.max(0, Math.min(6, dayIndex)),
      offsetY: e.clientY - rect.top,
    });
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  onBlockResizePointerDown(
    e: PointerEvent,
    entryId: string,
    edge: 'top' | 'bottom'
  ): void {
    e.preventDefault();
    e.stopPropagation();
    const entry = this.entries().find((x) => x.id === entryId);
    if (!entry) return;
    const start = new Date(entry.start);
    const end = new Date(entry.end ?? entry.start);
    this.resizeState.set({
      entryId,
      edge,
      startY: e.clientY,
      startStartMins: start.getHours() * 60 + start.getMinutes(),
      startEndMins: end.getHours() * 60 + end.getMinutes(),
    });
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  onGridPointerDown(e: PointerEvent): void {
    const target = e.target as HTMLElement;
    if (target.closest('.week-block') || target.closest('.week-calendar__time')) return;
    const grid = this.gridEl()?.nativeElement;
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.drawState.set({ startX: x, startY: y, currentX: x, currentY: y });
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  onGridPointerMove(e: PointerEvent): void {
    const grid = this.gridEl()?.nativeElement;
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const drag = this.dragState();
    if (drag) {
      const colWidth = rect.width / 7;
      const dayIndex = Math.max(
        0,
        Math.min(6, Math.floor((e.clientX - rect.left) / colWidth))
      );
      const contentTop = HEADER_HEIGHT_PX;
      const contentHeight = rect.height - contentTop;
      const slotHeight = contentHeight / this.totalRows();
      const slotIndex = Math.max(
        0,
        Math.min(
          this.totalRows() - 1,
          Math.floor((e.clientY - rect.top - contentTop) / slotHeight)
        )
      );
      this.dropTarget.set({ dayIndex, slotIndex });
      return;
    }

    const resize = this.resizeState();
    if (resize) {
      return;
    }

    const draw = this.drawState();
    if (draw) {
      this.drawState.set({
        ...draw,
        currentX: x,
        currentY: y,
      });
    }
  }

  onGridPointerUp(e: PointerEvent): void {
    const resize = this.resizeState();
    if (resize) {
      const grid = this.gridEl()?.nativeElement;
      if (grid) {
        const rect = grid.getBoundingClientRect();
        const contentTop = HEADER_HEIGHT_PX;
        const contentHeight = rect.height - contentTop;
        const slotHeight = contentHeight / this.totalRows();
        const deltaSlots = (e.clientY - resize.startY) / slotHeight;
        const deltaMins = Math.round(deltaSlots * SLOT_MINUTES);
        const entry = this.entries().find((x) => x.id === resize.entryId);
        if (entry) {
          let newStartMins = resize.startStartMins;
          let newEndMins = resize.startEndMins;
          if (resize.edge === 'top') {
            newStartMins = Math.max(
              HOUR_START * 60,
              Math.min(resize.startEndMins - 15, resize.startStartMins + deltaMins)
            );
          } else {
            newEndMins = Math.max(
              resize.startStartMins + 15,
              Math.min(HOUR_END * 60, resize.startEndMins + deltaMins)
            );
          }
          const newStart = new Date(entry.start);
          newStart.setHours(
            Math.floor(newStartMins / 60),
            newStartMins % 60,
            0,
            0
          );
          const newEnd = new Date(entry.end ?? entry.start);
          newEnd.setHours(
            Math.floor(newEndMins / 60),
            newEndMins % 60,
            0,
            0
          );
          this.entryResized.emit({
            entryId: resize.entryId,
            newStart: newStart.toISOString(),
            newEnd: newEnd.toISOString(),
            durationMinutes: Math.round(
              (newEnd.getTime() - newStart.getTime()) / 60_000
            ),
          });
        }
      }
      this.resizeState.set(null);
      return;
    }

    const drag = this.dragState();
    if (drag) {
      const target = this.dropTarget();
      if (target) {
        const weekStart = this.weekStart();
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + target.dayIndex);
        const dateIso = d.toISOString().slice(0, 10);
        const startMins = HOUR_START * 60 + target.slotIndex * SLOT_MINUTES;
        const startTime = `${Math.floor(startMins / 60)
          .toString()
          .padStart(2, '0')}:${(startMins % 60).toString().padStart(2, '0')}`;
        const entry = this.entries().find((x) => x.id === drag.entryId);
        const duration = entry?.durationMinutes ?? 60;
        const endMins = startMins + duration;
        const endTime = `${Math.floor(endMins / 60)
          .toString()
          .padStart(2, '0')}:${(endMins % 60).toString().padStart(2, '0')}`;
        this.entryMoved.emit({
          entryId: drag.entryId,
          newDateIso: dateIso,
          newStartTime: startTime,
          newEndTime: endTime,
        });
      }
      this.dragState.set(null);
      this.dropTarget.set(null);
      return;
    }

    const draw = this.drawState();
    if (draw) {
      const grid = this.gridEl()?.nativeElement;
      if (grid) {
        const rect = grid.getBoundingClientRect();
        const contentTop = HEADER_HEIGHT_PX;
        const contentHeight = rect.height - contentTop;
        const slotHeight = contentHeight / this.totalRows();
        const minY = Math.min(draw.startY, draw.currentY) - contentTop;
        const maxY = Math.max(draw.startY, draw.currentY) - contentTop;
        const startSlot = Math.max(
          0,
          Math.min(this.totalRows() - 1, Math.floor(minY / slotHeight))
        );
        const endSlot = Math.max(
          0,
          Math.min(this.totalRows(), Math.ceil(maxY / slotHeight))
        );
        const colWidth = rect.width / 7;
        const x = (draw.startX + draw.currentX) / 2;
        const dayIndex = Math.max(
          0,
          Math.min(6, Math.floor(x / colWidth))
        );
        const weekStart = this.weekStart();
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + dayIndex);
        const dateIso = d.toISOString().slice(0, 10);
        const startMins = HOUR_START * 60 + startSlot * SLOT_MINUTES;
        const endMins = HOUR_START * 60 + endSlot * SLOT_MINUTES;
        const startTime = `${Math.floor(startMins / 60)
          .toString()
          .padStart(2, '0')}:${(startMins % 60).toString().padStart(2, '0')}`;
        const endTime = `${Math.floor(endMins / 60)
          .toString()
          .padStart(2, '0')}:${(endMins % 60).toString().padStart(2, '0')}`;
        this.drawComplete.emit({ dateIso, startTime, endTime });
      }
      this.drawState.set(null);
    }
  }

  getDropTargetClass(dayIndex: number, slotIndex: number): string {
    const t = this.dropTarget();
    return t?.dayIndex === dayIndex && t?.slotIndex === slotIndex
      ? 'week-calendar__cell--drop'
      : '';
  }

  isDragging(entryId: string): boolean {
    return this.dragState()?.entryId === entryId;
  }

  getDrawRect(): { top: number; left: number; width: number; height: number } | null {
    const d = this.drawState();
    if (!d) return null;
    const top = Math.min(d.startY, d.currentY);
    const left = Math.min(d.startX, d.currentX);
    return {
      top,
      left,
      width: Math.abs(d.currentX - d.startX),
      height: Math.abs(d.currentY - d.startY),
    };
  }

  onEntryClick(entryId: string, e: Event): void {
    e.stopPropagation();
    e.preventDefault();
    this.entryClicked.emit(entryId);
  }
}
