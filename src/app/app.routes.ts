import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () =>
      import('./features/time-tracker/time-tracker.routes').then(
        (m) => m.timeTrackerRoutes
      ),
  },
];
