import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DebateService, DebateResponse } from '../../services/debate.service';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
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

  constructor(
    private formBuilder: FormBuilder,
    private debateService: DebateService
  ) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    this.form = this.formBuilder.group({
      question: ['', [Validators.required]]
    });
  }

  submitQuestion(): void {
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
    this.messages.push({
      role: 'user',
      text: question,
      timestamp: new Date()
    });
    this.form.reset();

    this.debateService.askQuestion(question).subscribe({
      next: (response: DebateResponse) => {
        this.responses.unshift(response);
        this.messages.push({
          role: 'assistant',
          text: response.response,
          timestamp: response.timestamp
        });
        this.isLoading = false;
      },
      error: (error: any) => {
        this.errorMessage = 'Failed to get response. Please try again.';
        this.messages.push({
          role: 'assistant',
          text: 'Sorry, I could not generate a response right now.',
          timestamp: new Date()
        });
        this.isLoading = false;
        console.error('Error:', error);
      }
    });
  }

  clearHistory(): void {
    this.responses = [];
    this.messages = [];
    this.activeQuestion = null;
    this.errorMessage = null;
    this.form.reset();
  }

  get questionControl() {
    return this.form.get('question');
  }
}
