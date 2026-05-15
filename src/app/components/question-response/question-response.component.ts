import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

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

interface ChatMessage {
  role: 'assistant' | 'narrator';
  text: string;
  timestamp: Date;
  displayName?: string;
  partyId?: string;
  modelInfo?: string;
}

@Component({
  selector: 'app-question-response',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './question-response.component.html',
  styleUrl: './question-response.component.scss'
})
export class QuestionResponseComponent implements OnInit {
  form!: FormGroup;

  responses: DebateResponse[] = [];
  messages: ChatMessage[] = [];

  activeQuestion: string | null = null;
  isLoading = false;
  errorMessage: string | null = null;
  showSettings = true;

  private renderedMessageCount = 0;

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
    private readonly debateService: DebateService
  ) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    this.form = this.formBuilder.group({
      question: ['', [Validators.required]],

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

  submitQuestion(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const question = this.form.get('question')?.value?.trim();

    if (!question) {
      return;
    }

    const settings = this.buildSettings();

    this.isLoading = true;
    this.errorMessage = null;
    this.activeQuestion = question;
    this.renderedMessageCount = 0;
    this.messages = [];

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

  getVisiblePersonalityIndexes(): number[] {
    const count = Number(this.form.get('debaterCount')?.value ?? 3);
    return Array.from({ length: count }, (_, index) => index + 1);
  }

  get questionControl() {
    return this.form.get('question');
  }

  private buildSettings(): DebateSettings {
    const raw = this.form.getRawValue();

    return {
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
}