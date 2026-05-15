import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { User } from '@angular/fire/auth';

import { QuestionResponseComponent } from './components/question-response/question-response.component';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    AsyncPipe,
    QuestionResponseComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'the-great-debate';

  private readonly authService = inject(AuthService);

  readonly user$ = this.authService.user$;

  signOut(): void {
    void this.authService.signOut();
  }

  getDisplayName(user: User): string {
    return user.displayName || user.email || 'Signed-in user';
  }
}