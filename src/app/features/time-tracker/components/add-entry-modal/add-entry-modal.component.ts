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
import { MOCK_PROJECT_TASKS, MOCK_FEATURES } from '../../data/mock-api.data';

export interface AddEntryFormModel {
  description: string;
  projectTask: string;
  feature: string;
  billable: boolean;
  startTime: string;
  endTime: string;
}

@Component({
  selector: 'app-add-entry-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './add-entry-modal.component.html',
  styleUrl: './add-entry-modal.component.scss',
})
export class AddEntryModalComponent {
  readonly open = input<boolean>(false);
  /** Pre-fill date (ISO) when opened from draw-to-create. */
  readonly prefilledDate = input<string | null>(null);
  /** Pre-fill start/end time when opened from draw-to-create. */
  readonly prefilledTime = input<{ start: string; end: string } | null>(null);

  readonly save = output<AddEntryFormModel>();
  readonly cancel = output<void>();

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

  readonly featureError = computed(() => {
    const c = this.form.get('feature');
    return this.submitted() && c?.invalid && c.touched
      ? 'Feature is required'
      : null;
  });

  readonly projectTaskOptions = MOCK_PROJECT_TASKS;
  readonly featureOptions = MOCK_FEATURES;

  readonly timeError = computed(() => {
    const start = this.form.get('startTime');
    const end = this.form.get('endTime');
    if (!this.submitted() || !start?.touched) return null;
    if (start?.invalid && start?.errors?.['required']) return 'Start time is required';
    if (end?.invalid && end?.errors?.['required']) return 'End time is required';
    return null;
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
      if (this.open()) {
        this.submitted.set(false);
        this.form.reset({
          description: '',
          projectTask: '',
          feature: '',
          billable: false,
          startTime: '09:00',
          endTime: '17:00',
        });
        const prefill = this.prefilledTime();
        const date = this.prefilledDate();
        if (prefill) {
          this.form.patchValue({
            startTime: prefill.start,
            endTime: prefill.end,
          });
        }
      }
    });
  }

  onClose(): void {
    this.cancel.emit();
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.save.emit(this.form.getRawValue() as AddEntryFormModel);
  }
}
