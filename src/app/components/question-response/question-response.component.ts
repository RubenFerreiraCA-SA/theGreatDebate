import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { User } from '@angular/fire/auth';
import { firstValueFrom, Subscription } from 'rxjs';

import { AuthPanelComponent } from '../auth-panel/auth-panel.component';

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
    AuthPanelComponent
  ],
  templateUrl: './question-response.component.html',
  styleUrl: './question-response.component.scss'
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

  readonly debateStyles: Array<{ value: DebateStyle; label: string }> = [
    { value: 'couch', label: '🍃 Potheads on a couch' },
    { value: 'pub', label: '🍺 Pub debate' },
    { value: 'dinner', label: '🍽️ Dinner party' },
    { value: 'podcast', label: '🎙️ Podcast panel' },
    { value: 'boardroom', label: '💼 Boardroom' },
    { value: 'conference', label: '🎓 Conference debate' }
  ];

  readonly narratorStyles: Array<{ value: NarratorStyle; label: string }> = [
    { value: 'chaos-host', label: '🔥 Chaos host' },
    { value: 'sharp-judge', label: '⚖️ Sharp judge' },
    { value: 'comedian', label: '😂 Comedian' },
    { value: 'professor', label: '🎓 Professor' },
    { value: 'sports-commentator', label: '🏁 Sports commentator' }
  ];

  readonly banterLevels: Array<{ value: BanterLevel; label: string }> = [
    { value: 'none', label: 'No banter' },
    { value: 'light', label: 'Light teasing' },
    { value: 'spicy', label: 'Spicy roasting' }
  ];

  readonly humourLevels: Array<{ value: HumourLevel; label: string }> = [
    { value: 'dry', label: 'Dry' },
    { value: 'balanced', label: 'Balanced' },
    { value: 'unhinged', label: 'Unhinged' }
  ];

  readonly personalityOptions: Array<{ value: ExpertPersonality; label: string }> = [
    { value: 'systems-thinker', label: '🧠 Systems thinker' },
    { value: 'contrarian', label: '⚔️ Contrarian' },
    { value: 'operator', label: '🛠️ Operator' },
    { value: 'optimist', label: '🌞 Optimist' },
    { value: 'skeptic', label: '🧐 Skeptic' },
    { value: 'comedian', label: '😂 Comedian' },
    { value: 'academic', label: '🎓 Academic' },
    { value: 'wild-card', label: '🃏 Wildcard' }
  ];

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly debateService: DebateService,
    private readonly authService: AuthService
  ) {}

  ngOnInit(): void {
    this.initializeForm();

    this.authSubscription = this.authService.user$.subscribe(user => {
      if (user) {
        this.runPendingDebateIfAvailable();
      }
    });
  }

  ngOnDestroy(): void {
    this.authSubscription?.unsubscribe();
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

    if (!user && this.hasUsedFreeTrial()) {
      this.savePendingDebate(question, settings);
      this.showAuthWall = true;
      return;
    }

    if (!user) {
      this.markFreeTrialAsUsed();
    }

    this.startDebate(question, settings);
  }

  clearHistory(): void {
    this.responses = [];
    this.messages = [];
    this.renderedMessageCount = 0;
    this.activeQuestion = null;
    this.errorMessage = null;
    this.form.patchValue({ question: '' });
  }

  toggleSettings(): void {
    this.showSettings = !this.showSettings;
  }

  closeAuthWall(): void {
    this.showAuthWall = false;
  }

  getVisiblePersonalityIndexes(): number[] {
    const count = Number(this.form.get('debaterCount')?.value ?? 3);
    return Array.from({ length: count }, (_, index) => index + 1);
  }

  get questionControl() {
    return this.form.get('question');
  }

  private startDebate(question: string, settings: DebateSettings): void {
    this.isLoading = true;
    this.errorMessage = null;
    this.activeQuestion = question;
    this.renderedMessageCount = 0;
    this.messages = [];
    this.showAuthWall = false;

    this.form.patchValue({ question: '' });

    this.debateService.askQuestion(question, settings).subscribe({
      next: (response: DebateResponse) => {
        this.responses[0] = response;

        const newMessages = response.messages.slice(this.renderedMessageCount);

        newMessages.forEach(message => {
          if (message.partyId === 'user') {
            return;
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
        this.isLoading = !response.messages.some(message => message.messageType === 'final');
      },
      error: (error: unknown) => {
        this.errorMessage = 'Backend request failed. Check the server terminal for details.';
        this.isLoading = false;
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

  private savePendingDebate(question: string, settings: DebateSettings): void {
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
    const rawPendingDebate = localStorage.getItem(this.pendingDebateStorageKey);

    if (!rawPendingDebate) {
      return;
    }

    localStorage.removeItem(this.pendingDebateStorageKey);

    const pendingDebate = JSON.parse(rawPendingDebate) as PendingDebate;

    this.patchFormFromSettings(pendingDebate.settings);
    this.startDebate(pendingDebate.question, pendingDebate.settings);
  }

  private patchFormFromSettings(settings: DebateSettings): void {
    this.form.patchValue({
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
}