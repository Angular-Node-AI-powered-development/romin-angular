import {
  Component,
  input,
  output,
  signal,
  computed,
  effect,
} from '@angular/core';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { TimeEntry } from '../../models';
import { MOCK_PROJECT_TASKS, MOCK_FEATURES } from '../../data/mock-api.data';

export interface EditEntryFormModel {
  description: string;
  projectTask: string;
  feature: string;
  billable: boolean;
  startTime: string;
  endTime: string;
}

@Component({
  selector: 'app-edit-entry-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './edit-entry-modal.component.html',
  styleUrl: './edit-entry-modal.component.scss',
})
export class EditEntryModalComponent {
  readonly open = input<boolean>(false);
  readonly entry = input<TimeEntry | null>(null);

  readonly save = output<{ entryId: string; value: EditEntryFormModel }>();
  readonly cancel = output<void>();
  readonly delete = output<string>();

  readonly form: FormGroup;
  readonly submitted = signal(false);

  readonly descriptionError = computed(() => {
    const c = this.form.get('description');
    return this.submitted() && c?.invalid && c.touched
      ? (c.errors?.['required'] ? 'Description is required' : null)
      : null;
  });

  readonly projectTaskError = computed(() => {
    const c = this.form.get('projectTask');
    return this.submitted() && c?.invalid && c.touched
      ? (c.value ? null : 'Select a task to add an entry')
      : null;
  });

  readonly projectTaskOptions = MOCK_PROJECT_TASKS;
  readonly featureOptions = MOCK_FEATURES;

  readonly featureError = computed(() => {
    const c = this.form.get('feature');
    return this.submitted() && c?.invalid && c.touched
      ? 'Feature is required'
      : null;
  });

  constructor(private readonly fb: FormBuilder) {
    this.form = this.fb.group({
      description: ['', Validators.required],
      projectTask: ['', Validators.required],
      feature: ['', Validators.required],
      billable: [false],
      startTime: ['09:00', Validators.required],
      endTime: ['17:00', Validators.required],
    });
    effect(() => {
      if (this.open() && this.entry()) {
        const e = this.entry()!;
        this.submitted.set(false);
        const start = new Date(e.start);
        const end = e.end ? new Date(e.end) : new Date(start.getTime() + (e.durationMinutes ?? 0) * 60_000);
        this.form.reset({
          description: e.description,
          projectTask: e.projectTask,
          feature: e.feature,
          billable: e.billable,
          startTime: `${start.getHours().toString().padStart(2, '0')}:${start.getMinutes().toString().padStart(2, '0')}`,
          endTime: `${end.getHours().toString().padStart(2, '0')}:${end.getMinutes().toString().padStart(2, '0')}`,
        });
      }
    });
  }

  onClose(): void {
    this.cancel.emit();
  }

  onSubmit(): void {
    const e = this.entry();
    if (!e) return;
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.save.emit({
      entryId: e.id,
      value: this.form.getRawValue() as EditEntryFormModel,
    });
  }

  onDelete(): void {
    const e = this.entry();
    if (e) this.delete.emit(e.id);
  }
}
