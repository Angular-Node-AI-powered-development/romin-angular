import { Routes } from '@angular/router';

export const timeTrackerRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/time-tracker-page/time-tracker-page.component').then(
            (m) => m.TimeTrackerPageComponent
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./pages/profile-page/profile-page.component').then(
            (m) => m.ProfilePageComponent
          ),
      },
    ],
  },
];
