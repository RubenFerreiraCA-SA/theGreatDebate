import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

import { environment } from '../../../environments/environment';
import { DebateSettings } from '../../models/debate-settings';
import { AnalyticsEvents } from './analytics.constants';

type AnalyticsParamValue = string | number | boolean | null;
type AnalyticsParams = Record<string, AnalyticsParamValue>;

@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {
  private readonly title = inject(Title);

  setPageTitle(title: string): void {
    this.title.setTitle(title);
    this.track('page_title_set', {
      page_title: title
    });
  }

  identifyUser(uid: string | null, userType: 'anonymous' | 'registered'): void {
    if (!environment.analytics.enabled) return;

    const gtag = this.getGtag();

    if (!gtag) return;

    gtag('set', {
      user_id: uid,
      user_properties: {
        user_type: userType
      }
    });
  }

  trackAppLoaded(): void {
    this.track(AnalyticsEvents.APP_LOADED, {
      app_name: 'the_great_debate'
    });
  }

  trackQuestionStarted(): void {
    this.track(AnalyticsEvents.QUESTION_STARTED);
  }

  trackQuestionTyped(question: string): void {
    this.track(AnalyticsEvents.QUESTION_TYPED, {
      question_length: question.length,
      question_length_bucket: this.getQuestionLengthBucket(question),
      contains_question_mark: question.includes('?')
    });
  }

  trackQuestionSubmitted(
    question: string,
    settings: DebateSettings,
    authenticated: boolean
  ): void {
    this.track(AnalyticsEvents.QUESTION_SUBMITTED, {
      ...this.getSettingsParams(settings),
      question_length: question.length,
      question_length_bucket: this.getQuestionLengthBucket(question),
      authenticated,
      user_type: authenticated ? 'registered' : 'anonymous'
    });
  }

  trackSettingsChanged(settings: DebateSettings): void {
    this.track(AnalyticsEvents.SETTINGS_CHANGED, this.getSettingsParams(settings));
  }

  trackSettingsPanelToggled(isOpen: boolean): void {
    this.track(AnalyticsEvents.SETTINGS_PANEL_TOGGLED, {
      settings_panel_open: isOpen
    });
  }

  trackAuthWallShown(question: string, settings: DebateSettings): void {
    this.track(AnalyticsEvents.AUTH_WALL_SHOWN, {
      ...this.getSettingsParams(settings),
      question_length: question.length,
      question_length_bucket: this.getQuestionLengthBucket(question),
      had_pending_question: true
    });
  }

  trackAuthWallClosed(secondsOnWall: number): void {
    this.track(AnalyticsEvents.AUTH_WALL_CLOSED, {
      seconds_on_auth_wall: secondsOnWall
    });
  }

  trackAuthStarted(mode: 'login' | 'signup' | 'google'): void {
    const eventName =
      mode === 'signup'
        ? AnalyticsEvents.AUTH_SIGNUP_STARTED
        : mode === 'google'
          ? AnalyticsEvents.AUTH_GOOGLE_STARTED
          : AnalyticsEvents.AUTH_LOGIN_STARTED;

    this.track(eventName, {
      auth_provider: mode === 'google' ? 'google' : 'email'
    });
  }

  trackAuthSuccess(mode: 'login' | 'signup' | 'google'): void {
    const eventName =
      mode === 'signup'
        ? AnalyticsEvents.AUTH_SIGNUP_SUCCESS
        : mode === 'google'
          ? AnalyticsEvents.AUTH_GOOGLE_SUCCESS
          : AnalyticsEvents.AUTH_LOGIN_SUCCESS;

    this.track(eventName, {
      auth_provider: mode === 'google' ? 'google' : 'email'
    });
  }

  trackAuthFailed(mode: 'login' | 'signup' | 'google', errorCode: string): void {
    const eventName =
      mode === 'signup'
        ? AnalyticsEvents.AUTH_SIGNUP_FAILED
        : mode === 'google'
          ? AnalyticsEvents.AUTH_GOOGLE_FAILED
          : AnalyticsEvents.AUTH_LOGIN_FAILED;

    this.track(eventName, {
      auth_provider: mode === 'google' ? 'google' : 'email',
      error_code: errorCode
    });
  }

  trackPasswordResetRequested(): void {
    this.track(AnalyticsEvents.PASSWORD_RESET_REQUESTED);
  }

  trackDebateStarted(
    question: string,
    settings: DebateSettings,
    authenticated: boolean
  ): void {
    this.track(AnalyticsEvents.DEBATE_STARTED, {
      ...this.getSettingsParams(settings),
      question_length: question.length,
      question_length_bucket: this.getQuestionLengthBucket(question),
      authenticated,
      user_type: authenticated ? 'registered' : 'anonymous'
    });
  }

  trackDebateFirstResponse(millisecondsToFirstResponse: number, settings: DebateSettings): void {
    this.track(AnalyticsEvents.DEBATE_FIRST_RESPONSE, {
      ...this.getSettingsParams(settings),
      milliseconds_to_first_response: millisecondsToFirstResponse,
      response_time_bucket: this.getResponseTimeBucket(millisecondsToFirstResponse)
    });
  }

  trackDebateCompleted(
    totalMilliseconds: number,
    messageCount: number,
    settings: DebateSettings
  ): void {
    this.track(AnalyticsEvents.DEBATE_COMPLETED, {
      ...this.getSettingsParams(settings),
      total_debate_milliseconds: totalMilliseconds,
      message_count: messageCount
    });
  }

  trackDebateFailed(settings: DebateSettings, errorMessage: string): void {
    this.track(AnalyticsEvents.DEBATE_FAILED, {
      ...this.getSettingsParams(settings),
      error_message: errorMessage.slice(0, 100)
    });
  }

  trackSupportClicked(): void {
    this.track(AnalyticsEvents.SUPPORT_CLICKED);
  }

  trackSignOut(): void {
    this.track(AnalyticsEvents.SIGN_OUT);
  }

  private track(eventName: string, params: AnalyticsParams = {}): void {
    if (!environment.analytics.enabled) return;

    const gtag = this.getGtag();

    if (!gtag) {
      console.warn('[Analytics] gtag not available', eventName, params);
      return;
    }

    gtag('event', eventName, {
      ...params,
      debug_mode: environment.analytics.debug
    });

    if (environment.analytics.debug) {
      console.info('[Analytics]', eventName, params);
    }
  }

  private getGtag(): ((...args: unknown[]) => void) | null {
    return (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag ?? null;
  }

  private getSettingsParams(settings: DebateSettings): AnalyticsParams {
    return {
      debate_mode: settings.debateMode,
      debate_style: settings.debateStyle,
      narrator_style: settings.narratorStyle,
      banter_level: settings.banterLevel,
      humour_level: settings.humourLevel,
      debater_count: settings.debaterCount,
      max_rounds: settings.maxRounds,
      response_paragraphs: settings.responseParagraphs,
      end_on_consensus: settings.endOnConsensus,
      personalities: settings.expertPersonalities.join(',')
    };
  }

  private getQuestionLengthBucket(question: string): string {
    const length = question.length;

    if (length < 20) return '0_19';
    if (length < 50) return '20_49';
    if (length < 100) return '50_99';
    if (length < 200) return '100_199';

    return '200_plus';
  }

  private getResponseTimeBucket(milliseconds: number): string {
    if (milliseconds < 2000) return 'under_2s';
    if (milliseconds < 5000) return '2s_5s';
    if (milliseconds < 10000) return '5s_10s';
    if (milliseconds < 20000) return '10s_20s';

    return '20s_plus';
  }
}