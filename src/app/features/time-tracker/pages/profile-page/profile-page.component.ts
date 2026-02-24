import { Component } from '@angular/core';

/** Profile page: static avatar and name per CONTRACT-Story-5. */
@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.scss',
})
export class ProfilePageComponent {
  /** Static profile data (no backend per contract). */
  readonly name = 'User';
}
