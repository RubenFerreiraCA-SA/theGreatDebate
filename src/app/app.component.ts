import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { User } from '@angular/fire/auth';

import { LanguageSelectorComponent } from './components/language-selector/language-selector.component';
import { QuestionResponseComponent } from './components/question-response/question-response.component';
import { AuthService } from './services/auth.service';
import { TranslatePipe } from './services/i18n/translate.pipe';
import { TranslationService } from './services/i18n/translation.service';
import { AnalyticsService } from './services/analytics/analytics.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    AsyncPipe,
    LanguageSelectorComponent,
    QuestionResponseComponent,
    TranslatePipe
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'the-great-debate';

  private readonly authService = inject(AuthService);
  private readonly translationService = inject(TranslationService);
  private readonly analyticsService = inject(AnalyticsService);

  readonly user$ = this.authService.user$;
  
  ngOnInit(): void {
  console.log('APP INIT');
  this.analyticsService.trackAppLoaded();
}

  signOut(): void {
    void this.authService.signOut();
  }

  getDisplayName(user: User): string {
    return user.displayName
      || user.email
      || this.translationService.translate('app.signedInUserFallback');
  }
}
