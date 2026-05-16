import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import {
  debounceTime,
  distinctUntilChanged,
  firstValueFrom,
  map,
  Subscription
} from 'rxjs';

import {
  BanterLevel,
  DebateSettings,
  DebateStyle,
  ExpertPersonality,
  HumourLevel,
  NarratorStyle
} from '../../models/debate-settings';

import { DebateResponse } from '../../models/debate-response';
import { DebateService } from '../../services/debate.service';
import { AuthService } from '../../services/auth.service';
import { AnalyticsService } from '../../services/analytics/analytics.service';
import { TranslationService } from '../../services/i18n/translation.service';
import { AuthPanelComponent } from '../auth-panel/auth-panel.component';
import { TranslatePipe } from '../../services/i18n/translate.pipe';

interface ChatMessage {
  role: 'assistant' | 'narrator';
  text: string;
  timestamp: Date;
  displayName?: string;
  partyId?: string;
  modelInfo?: string;
}

interface PendingDebate {
  question: string;
  settings: DebateSettings;
}

@Component({
  selector: 'app-question-response',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AuthPanelComponent,
    TranslatePipe
  ],
  templateUrl: './question-response.component.html',
  styleUrls: ['./question-response.component.scss']
})
export class QuestionResponseComponent implements OnInit, OnDestroy {
  private readonly freeTrialStorageKey = 'great_debate_free_trial_used';
  private readonly pendingDebateStorageKey = 'great_debate_pending_debate';

  form!: FormGroup;

  responses: DebateResponse[] = [];
  messages: ChatMessage[] = [];

  activeQuestion: string | null = null;
  isLoading = false;
  errorMessage: string | null = null;
  showSettings = true;
  showAuthWall = false;

  private renderedMessageCount = 0;
  private authSubscription?: Subscription;
  private settingsSubscription?: Subscription;

  private questionTypedTracked = false;
  private authWallShownAt: number | null = null;
  private debateStartedAt: number | null = null;
  private firstResponseTracked = false;

  readonly debateStyles: Array<{ value: DebateStyle; labelKey: string }> = [
    { value: 'couch', labelKey: 'debateStyle.couch' },
    { value: 'pub', labelKey: 'debateStyle.pub' },
    { value: 'dinner', labelKey: 'debateStyle.dinner' },
    { value: 'podcast', labelKey: 'debateStyle.podcast' },
    { value: 'boardroom', labelKey: 'debateStyle.boardroom' },
    { value: 'conference', labelKey: 'debateStyle.conference' }
  ];

  readonly narratorStyles: Array<{ value: NarratorStyle; labelKey: string }> = [
    { value: 'chaos-host', labelKey: 'narratorStyle.chaosHost' },
    { value: 'sharp-judge', labelKey: 'narratorStyle.sharpJudge' },
    { value: 'comedian', labelKey: 'narratorStyle.comedian' },
    { value: 'professor', labelKey: 'narratorStyle.professor' },
    { value: 'sports-commentator', labelKey: 'narratorStyle.sportsCommentator' }
  ];

  readonly banterLevels: Array<{ value: BanterLevel; labelKey: string }> = [
    { value: 'none', labelKey: 'banter.none' },
    { value: 'light', labelKey: 'banter.light' },
    { value: 'spicy', labelKey: 'banter.spicy' }
  ];

  readonly humourLevels: Array<{ value: HumourLevel; labelKey: string }> = [
    { value: 'dry', labelKey: 'humour.dry' },
    { value: 'balanced', labelKey: 'humour.balanced' },
    { value: 'unhinged', labelKey: 'humour.unhinged' }
  ];

  readonly personalityOptions: Array<{ value: ExpertPersonality; labelKey: string }> = [
    { value: 'systems-thinker', labelKey: 'personality.systemsThinker' },
    { value: 'contrarian', labelKey: 'personality.contrarian' },
    { value: 'operator', labelKey: 'personality.operator' },
    { value: 'optimist', labelKey: 'personality.optimist' },
    { value: 'skeptic', labelKey: 'personality.skeptic' },
    { value: 'comedian', labelKey: 'personality.comedian' },
    { value: 'academic', labelKey: 'personality.academic' },
    { value: 'wild-card', labelKey: 'personality.wildCard' }
  ];

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly debateService: DebateService,
    private readonly authService: AuthService,
    public readonly analyticsService: AnalyticsService,
    private readonly translationService: TranslationService
  ) {}

  ngOnInit(): void {
    this.initializeForm();

    this.analyticsService.setPageTitle(
      'The Great Debate | Start an AI Debate'
    );

    this.settingsSubscription = this.form.valueChanges
      .pipe(
        debounceTime(800),
        map(() => this.buildSettings()),
        map(settings => ({
          settings,
          fingerprint: JSON.stringify(settings)
        })),
        distinctUntilChanged((previous, current) => previous.fingerprint === current.fingerprint)
      )
      .subscribe(({ settings }) => {
        this.analyticsService.trackSettingsChanged(settings);
      });

    this.authSubscription = this.authService.user$.subscribe(user => {
      if (user) {
        this.runPendingDebateIfAvailable();
      }
    });
  }

  ngOnDestroy(): void {
    this.authSubscription?.unsubscribe();
    this.settingsSubscription?.unsubscribe();
  }

  clearHistory(): void {
    this.responses = [];
    this.messages = [];
    this.renderedMessageCount = 0;
    this.activeQuestion = null;
    this.errorMessage = null;
    this.debateStartedAt = null;
    this.firstResponseTracked = false;
    this.questionTypedTracked = false;
    this.form.patchValue({ question: '' });
  }

  toggleSettings(): void {
    this.showSettings = !this.showSettings;

    this.analyticsService.trackSettingsPanelToggled(
      this.showSettings
    );
  }

  closeAuthWall(): void {
    const secondsOnWall = this.authWallShownAt
      ? Math.round((Date.now() - this.authWallShownAt) / 1000)
      : 0;

    this.analyticsService.trackAuthWallClosed(
      secondsOnWall
    );

    this.authWallShownAt = null;
    this.showAuthWall = false;
  }

  getVisiblePersonalityIndexes(): number[] {
    const count = Number(this.form.get('debaterCount')?.value ?? 3);

    return Array.from(
      { length: count },
      (_, index) => index + 1
    );
  }

  get questionControl() {
    return this.form.get('question');
  }

  onQuestionFocus(): void {
    this.analyticsService.trackQuestionStarted();
  }

  onQuestionInput(): void {
    if (this.questionTypedTracked) {
      return;
    }

    const question = this.form.get('question')?.value?.trim() ?? '';

    if (question.length >= 20) {
      this.questionTypedTracked = true;

      this.analyticsService.trackQuestionTyped(question);
    }
  }

  async submitQuestion(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const question = this.form.get('question')?.value?.trim();

    if (!question) {
      return;
    }

    const settings = this.buildSettings();
    const user = await firstValueFrom(this.authService.user$);
    const authenticated = Boolean(user);

    this.analyticsService.trackQuestionSubmitted(
      question,
      settings,
      authenticated
    );

    if (!user && this.hasUsedFreeTrial()) {
      this.savePendingDebate(question, settings);

      this.authWallShownAt = Date.now();
      this.showAuthWall = true;

      this.analyticsService.setPageTitle(
        'The Great Debate | Continue Your Debate'
      );

      this.analyticsService.trackAuthWallShown(
        question,
        settings
      );

      return;
    }

    if (!user) {
      this.markFreeTrialAsUsed();
    }

    this.startDebate(
      question,
      settings,
      authenticated
    );
  }

  private initializeForm(): void {
    this.form = this.formBuilder.group({
      question: ['', [Validators.required]],

      debateMode: ['standard-debate'],
      debaterCount: [3, [Validators.required, Validators.min(1), Validators.max(5)]],
      maxRounds: [3, [Validators.required, Validators.min(1), Validators.max(3)]],
      endOnConsensus: [true],

      debateStyle: ['dinner'],
      narratorStyle: ['sharp-judge'],
      banterLevel: ['light'],
      humourLevel: ['balanced'],
      responseParagraphs: [2, [Validators.required, Validators.min(1), Validators.max(5)]],

      personality1: ['systems-thinker'],
      personality2: ['contrarian'],
      personality3: ['operator'],
      personality4: ['optimist'],
      personality5: ['wild-card']
    });
  }

  private patchFormFromSettings(settings: DebateSettings): void {
    this.form.patchValue({
      debateMode: settings.debateMode ?? 'standard-debate',
      debaterCount: settings.debaterCount,
      maxRounds: settings.maxRounds,
      endOnConsensus: settings.endOnConsensus,
      debateStyle: settings.debateStyle,
      narratorStyle: settings.narratorStyle,
      banterLevel: settings.banterLevel,
      humourLevel: settings.humourLevel,
      responseParagraphs: settings.responseParagraphs,
      personality1: settings.expertPersonalities[0] ?? 'systems-thinker',
      personality2: settings.expertPersonalities[1] ?? 'contrarian',
      personality3: settings.expertPersonalities[2] ?? 'operator',
      personality4: settings.expertPersonalities[3] ?? 'optimist',
      personality5: settings.expertPersonalities[4] ?? 'wild-card'
    });
  }

  private startDebate(
    question: string,
    settings: DebateSettings,
    authenticated = true
  ): void {
    this.isLoading = true;
    this.errorMessage = null;
    this.activeQuestion = question;
    this.renderedMessageCount = 0;
    this.messages = [];
    this.showAuthWall = false;

    this.debateStartedAt = Date.now();
    this.firstResponseTracked = false;

    this.analyticsService.setPageTitle(
      `The Great Debate | ${question.slice(0, 60)}`
    );

    this.analyticsService.trackDebateStarted(
      question,
      settings,
      authenticated
    );

    this.form.patchValue({ question: '' });
    this.questionTypedTracked = false;

    this.debateService.askQuestion(question, settings).subscribe({
      next: (response: DebateResponse) => {
        this.responses[0] = response;

        const newMessages = response.messages.slice(
          this.renderedMessageCount
        );

        newMessages.forEach(message => {
          if (message.partyId === 'user') {
            return;
          }

          if (!this.firstResponseTracked && this.debateStartedAt) {
            this.firstResponseTracked = true;

            this.analyticsService.trackDebateFirstResponse(
              Date.now() - this.debateStartedAt,
              settings
            );
          }

          this.messages.push({
            role: message.partyId === 'narrator' ? 'narrator' : 'assistant',
            text: message.content,
            timestamp: message.timestamp,
            displayName: message.displayName,
            partyId: message.partyId,
            modelInfo: message.modelInfo
          });
        });

        this.renderedMessageCount = response.messages.length;

        const isComplete = response.messages.some(
          message => message.messageType === 'final'
        );

        this.isLoading = !isComplete;

        if (isComplete && this.debateStartedAt) {
          this.analyticsService.setPageTitle(
            'The Great Debate | Debate Complete'
          );

          this.analyticsService.trackDebateCompleted(
            Date.now() - this.debateStartedAt,
            response.messages.length,
            settings
          );

          this.debateStartedAt = null;
        }
      },
      error: (error: unknown) => {
        this.errorMessage = this.translationService.translate(
          'question.backendError'
        );

        this.isLoading = false;

        this.analyticsService.trackDebateFailed(
          settings,
          error instanceof Error ? error.message : 'unknown_error'
        );

        console.error('Debate error:', error);
      }
    });
  }

  private buildSettings(): DebateSettings {
    const raw = this.form.getRawValue();

    return {
      debateMode: raw.debateMode,
      debaterCount: Number(raw.debaterCount),
      maxRounds: Number(raw.maxRounds),
      endOnConsensus: Boolean(raw.endOnConsensus),
      debateStyle: raw.debateStyle,
      narratorStyle: raw.narratorStyle,
      banterLevel: raw.banterLevel,
      humourLevel: raw.humourLevel,
      responseParagraphs: Number(raw.responseParagraphs),
      expertPersonalities: [
        raw.personality1,
        raw.personality2,
        raw.personality3,
        raw.personality4,
        raw.personality5
      ]
    };
  }

  private hasUsedFreeTrial(): boolean {
    return localStorage.getItem(this.freeTrialStorageKey) === 'true';
  }

  private markFreeTrialAsUsed(): void {
    localStorage.setItem(this.freeTrialStorageKey, 'true');
  }

  private savePendingDebate(
    question: string,
    settings: DebateSettings
  ): void {
    const pendingDebate: PendingDebate = {
      question,
      settings
    };

    localStorage.setItem(
      this.pendingDebateStorageKey,
      JSON.stringify(pendingDebate)
    );
  }

  private runPendingDebateIfAvailable(): void {
    const rawPendingDebate = localStorage.getItem(
      this.pendingDebateStorageKey
    );

    if (!rawPendingDebate) {
      return;
    }

    localStorage.removeItem(this.pendingDebateStorageKey);

    const pendingDebate = JSON.parse(rawPendingDebate) as PendingDebate;

    this.patchFormFromSettings(pendingDebate.settings);

    this.startDebate(
      pendingDebate.question,
      pendingDebate.settings,
      true
    );
  }
}