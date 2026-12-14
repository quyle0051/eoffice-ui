import { Notifications } from './services/notifications';
import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  readonly notices = inject(Notifications).items;
  protected readonly title = signal('eoffice-ui');
}
