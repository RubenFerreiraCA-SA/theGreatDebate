import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { User } from '@angular/fire/auth';

import { LanguageSelectorComponent } from './components/language-selector/language-selector.component';
import { QuestionResponseComponent } from './components/question-response/question-response.component';
import { AuthService } from './services/auth.service';
import { AnalyticsService } from './services/analytics/analytics.service';
import { TranslatePipe } from './services/i18n/translate.pipe';
import { TranslationService } from './services/i18n/translation.service';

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
export class AppComponent implements OnInit {
  title = 'the-great-debate';

  private readonly authService = inject(AuthService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly translationService = inject(TranslationService);

  readonly user$ = this.authService.user$;

  ngOnInit(): void {
    this.analyticsService.setPageTitle(
      'The Great Debate | AI Panel Debates & Multi-AI Discussions'
    );

    this.analyticsService.trackAppLoaded();

    this.user$.subscribe(user => {
      this.analyticsService.identifyUser(
        user?.uid ?? null,
        user ? 'registered' : 'anonymous'
      );
    });
  }

  signOut(): void {
    this.analyticsService.trackSignOut();
    void this.authService.signOut();
  }

  getDisplayName(user: User): string {
    return user.displayName
      || user.email
      || this.translationService.translate('app.signedInUserFallback');
  }
}
