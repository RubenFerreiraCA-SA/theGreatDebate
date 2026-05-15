import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-auth-panel',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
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
    private readonly authService: AuthService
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

    const { email, password } = this.form.getRawValue();

    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    try {
      if (this.isSignUpMode) {
        await this.authService.signUpWithEmail(email, password);
      } else {
        await this.authService.signInWithEmail(email, password);
      }

      this.signedIn.emit();
    } catch (error) {
      this.errorMessage = this.getFriendlyError(error);
    } finally {
      this.isLoading = false;
    }
  }

  async signInWithGoogle(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    try {
      await this.authService.signInWithGoogle();
      this.signedIn.emit();
    } catch (error) {
      this.errorMessage = this.getFriendlyError(error);
    } finally {
      this.isLoading = false;
    }
  }

  async resetPassword(): Promise<void> {
    const email = this.form.get('email')?.value;

    if (!email) {
      this.errorMessage = 'Enter your email first, then click reset password.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    try {
      await this.authService.resetPassword(email);
      this.successMessage = 'Password reset email sent.';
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

  private getFriendlyError(error: unknown): string {
    const code = typeof error === 'object' && error && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

    const map: Record<string, string> = {
      'auth/email-already-in-use': 'That email is already registered. Try signing in instead.',
      'auth/invalid-email': 'That email address does not look valid.',
      'auth/invalid-credential': 'Email or password is incorrect.',
      'auth/user-not-found': 'No account found for that email.',
      'auth/wrong-password': 'Password is incorrect.',
      'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
      'auth/weak-password': 'Password should be at least 6 characters.'
    };

    return map[code] ?? 'Authentication failed. Please try again.';
  }
}