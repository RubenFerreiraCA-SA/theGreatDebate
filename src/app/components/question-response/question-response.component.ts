import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiConfigService } from '../../services/api-config.service';
import { DebateResponse } from '../../models/debate-response';
import { DebateService } from '../../services/debate.service';

interface ChatMessage {
  role: 'user' | 'assistant' | 'narrator';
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
  private renderedMessageCount = 0;
  activeQuestion: string | null = null;
  isLoading = false;
  errorMessage: string | null = null;
  missingApiKeys: string[] = [];
  showApiKeyPanel = false;
  apiKeyInput: Record<string, string> = {};

  constructor(
    private formBuilder: FormBuilder,
    private debateService: DebateService,
    private apiConfigService: ApiConfigService
  ) {}

  ngOnInit(): void {
    this.initializeForm();
    this.checkApiKeys();
  }

  private checkApiKeys(): void {
    this.missingApiKeys = this.apiConfigService.getRequiredKeys();
    if (this.missingApiKeys.length > 0) {
      this.showApiKeyPanel = true;
      this.errorMessage = `⚠️ Missing API keys: ${this.missingApiKeys.join(', ')}`;
    }
  }

  private initializeForm(): void {
    this.form = this.formBuilder.group({
      question: ['', [Validators.required]]
    });
  }

  submitQuestion(): void {
    // Check API keys first
    if (this.apiConfigService.getRequiredKeys().length > 0) {
      this.showApiKeyPanel = true;
      this.errorMessage = '⚠️ Please configure API keys first';
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const question = this.form.get('question')?.value.trim();
    if (!question) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.activeQuestion = question;
    this.renderedMessageCount = 0;
    this.form.reset();

    this.debateService.askQuestion(question).subscribe({
      next: (response: DebateResponse) => {
        if (this.responses.length === 0 || this.responses[0].question !== response.question) {
          this.responses.unshift(response);
        } else {
          this.responses[0] = response;
        }

        const newMessages = response.messages.slice(this.renderedMessageCount);
        newMessages.forEach(msg => {
          // Skip user messages - they're displayed in the "Current question" box
          if (msg.partyId === 'user') {
            return;
          }
          this.messages.push({
            role: msg.partyId === 'narrator' ? 'narrator' : 'assistant',
            text: msg.content,
            timestamp: msg.timestamp,
            displayName: msg.displayName,
            partyId: msg.partyId,
            modelInfo: msg.modelInfo
          });
        });

        this.renderedMessageCount = response.messages.length;
        this.isLoading = !response.messages.some(msg => msg.messageType === 'final');
      },
      error: (error: any) => {
        this.errorMessage = `Error: ${error?.message || 'Failed to get response'}. Check API keys and try again.`;
        this.isLoading = false;
        console.error('Debate error:', error);
      }
    });
  }

  saveApiKeys(): void {
    const config: any = {};
    if (this.apiKeyInput['openai']) config.openaiKey = this.apiKeyInput['openai'];
    if (this.apiKeyInput['anthropic']) config.anthropicKey = this.apiKeyInput['anthropic'];
    if (this.apiKeyInput['google']) config.googleKey = this.apiKeyInput['google'];

    this.apiConfigService.saveConfig(config);
    this.checkApiKeys();
    this.showApiKeyPanel = false;
    this.apiKeyInput = {};
    
    if (this.missingApiKeys.length === 0) {
      this.errorMessage = '✅ API keys configured successfully!';
      setTimeout(() => {
        this.errorMessage = null;
      }, 3000);
    }
  }

  toggleApiKeyPanel(): void {
    this.showApiKeyPanel = !this.showApiKeyPanel;
  }

  clearHistory(): void {
    this.responses = [];
    this.messages = [];
    this.renderedMessageCount = 0;
    this.activeQuestion = null;
    this.errorMessage = null;
    this.form.reset();
  }

  get questionControl() {
    return this.form.get('question');
  }
}
