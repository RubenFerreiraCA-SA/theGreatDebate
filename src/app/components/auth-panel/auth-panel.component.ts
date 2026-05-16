import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { AuthService } from '../../services/auth.service';
import { AnalyticsService } from '../../services/analytics/analytics.service';
import { TranslatePipe } from '../../services/i18n/translate.pipe';
import { TranslationService } from '../../services/i18n/translation.service';

@Component({
  selector: 'app-auth-panel',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslatePipe],
  templateUrl: './auth-panel.component.html',
  styleUrl: './auth-panel.component.scss'
})
export class AuthPanelComponent {
  @Output() signedIn = new EventEmitter<void>();

  form: FormGroup;
  isSignUpMode = false;
  isLoading = false;
  errorMessage: string | null = null;
  successMessage: string | null = null;

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly authService: AuthService,
    private readonly analyticsService: AnalyticsService,
    private readonly translationService: TranslationService
  ) {
    this.form = this.formBuilder.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  toggleMode(): void {
    this.isSignUpMode = !this.isSignUpMode;
    this.errorMessage = null;
    this.successMessage = null;
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const mode = this.isSignUpMode ? 'signup' : 'login';
    const { email, password } = this.form.getRawValue();

    this.analyticsService.trackAuthStarted(mode);

    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    try {
      if (this.isSignUpMode) {
        await this.authService.signUpWithEmail(email, password);
      } else {
        await this.authService.signInWithEmail(email, password);
      }

      this.analyticsService.trackAuthSuccess(mode);
      this.signedIn.emit();
    } catch (error) {
      const code = this.getErrorCode(error);
      this.analyticsService.trackAuthFailed(mode, code);
      this.errorMessage = this.getFriendlyError(error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithGoogle(): Promise<void> {
    this.analyticsService.trackAuthStarted('google');

    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    try {
      await this.authService.signInWithGoogle();
      this.analyticsService.trackAuthSuccess('google');
      this.signedIn.emit();
    } catch (error) {
      const code = this.getErrorCode(error);
      this.analyticsService.trackAuthFailed('google', code);
      this.errorMessage = this.getFriendlyError(error);
    } finally {
      this.isLoading = false;
    }
  }

  async resetPassword(): Promise<void> {
    const email = this.form.get('email')?.value;

    if (!email) {
      this.errorMessage = this.translationService.translate('auth.enterEmailFirst');
      return;
    }

    this.analyticsService.trackPasswordResetRequested();

    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    try {
      await this.authService.resetPassword(email);
      this.successMessage = this.translationService.translate('auth.passwordResetSent');
    } catch (error) {
      this.errorMessage = this.getFriendlyError(error);
    } finally {
      this.isLoading = false;
    }
  }

  get emailControl() {
    return this.form.get('email');
  }

  get passwordControl() {
    return this.form.get('password');
  }

  private getErrorCode(error: unknown): string {
    return typeof error === 'object' && error && 'code' in error
      ? String((error as { code: unknown }).code)
      : 'unknown';
  }

  private getFriendlyError(error: unknown): string {
    const code = this.getErrorCode(error);

    const map: Record<string, string> = {
      'auth/email-already-in-use': 'auth.error.emailAlreadyInUse',
      'auth/invalid-email': 'auth.error.invalidEmail',
      'auth/invalid-credential': 'auth.error.invalidCredential',
      'auth/user-not-found': 'auth.error.userNotFound',
      'auth/wrong-password': 'auth.error.wrongPassword',
      'auth/popup-closed-by-user': 'auth.error.popupClosed',
      'auth/weak-password': 'auth.error.weakPassword'
    };

    return this.translationService.translate(map[code] ?? 'auth.error.fallback');
  }
}