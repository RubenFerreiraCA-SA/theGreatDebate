import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import {
  DebateApiRequest,
  DebateApiResponse
} from './debate.models';
import { ApiConfigService } from './api-config.service';

@Injectable({
  providedIn: 'root'
})
export class DebateApiService {
  constructor(
    private readonly http: HttpClient,
    private readonly configService: ApiConfigService
  ) {
    this.validateApiKeys();
  }

  private validateApiKeys(): void {
    const missing = this.configService.getRequiredKeys();
    if (missing.length > 0) {
      console.warn('⚠️  Missing API keys:', missing);
      console.warn('Set API keys in the browser console:');
      console.warn('  window.setApiKey("OPENAI_API_KEY", "sk-...")');
      console.warn('  window.setApiKey("ANTHROPIC_API_KEY", "sk-ant-...")');
      console.warn('  window.setApiKey("GOOGLE_API_KEY", "...")');
    }
  }

  askParty(request: DebateApiRequest): Observable<DebateApiResponse> {
    const { party, question, messages } = request;

    // Route to appropriate API based on provider
    switch (party.provider) {
      case 'openai':
        return this.callOpenAI(party, question, messages);
      case 'anthropic':
        return this.callAnthropic(party, question, messages);
      case 'google':
        return this.callGoogle(party, question, messages);
      default:
        return throwError(() => new Error(`Unknown provider: ${party.provider}`));
    }
  }

  private callOpenAI(party: any, question: string, messages: any[]): Observable<DebateApiResponse> {
    const config = this.configService.loadConfig();
    if (!config.openaiKey) {
      return throwError(() => new Error('OPENAI_API_KEY not configured'));
    }

    const systemPrompt = party.systemPrompt;
    const conversationHistory = messages
      .filter(m => m.partyId !== 'user' || m.messageType === 'question')
      .map(m => ({
        role: m.partyId === 'user' ? 'user' : 'assistant',
        content: m.content
      }));

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${config.openaiKey}`,
      'Content-Type': 'application/json'
    });

    const body = {
      model: party.model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...conversationHistory,
        { role: 'user', content: question }
      ],
      temperature: party.temperature,
      max_tokens: 1000
    };

    return this.http.post<any>('https://api.openai.com/v1/chat/completions', body, { headers }).pipe(
      map(response => ({
        partyId: party.id,
        response: response.choices[0].message.content,
        timestamp: new Date()
      })),
      catchError(error => {
        console.error('OpenAI API error:', error);
        return throwError(() => error);
      })
    );
  }

  private callAnthropic(party: any, question: string, messages: any[]): Observable<DebateApiResponse> {
    const config = this.configService.loadConfig();
    if (!config.anthropicKey) {
      return throwError(() => new Error('ANTHROPIC_API_KEY not configured'));
    }

    const systemPrompt = party.systemPrompt;
    const conversationHistory = messages
      .filter(m => m.partyId !== 'user' || m.messageType === 'question')
      .map(m => ({
        role: m.partyId === 'user' ? 'user' : 'assistant',
        content: m.content
      }));

    const headers = new HttpHeaders({
      'x-api-key': config.anthropicKey,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json'
    });

    const body = {
      model: party.model,
      max_tokens: 1000,
      system: systemPrompt,
      messages: [
        ...conversationHistory,
        { role: 'user', content: question }
      ]
    };

    return this.http.post<any>('https://api.anthropic.com/v1/messages', body, { headers }).pipe(
      map(response => ({
        partyId: party.id,
        response: response.content[0].text,
        timestamp: new Date()
      })),
      catchError(error => {
        console.error('Anthropic API error:', error);
        return throwError(() => error);
      })
    );
  }

  private callGoogle(party: any, question: string, messages: any[]): Observable<DebateApiResponse> {
    const config = this.configService.loadConfig();
    if (!config.googleKey) {
      return throwError(() => new Error('GOOGLE_API_KEY not configured'));
    }

    const systemPrompt = party.systemPrompt;
    const conversationHistory = messages
      .filter(m => m.partyId !== 'user' || m.messageType === 'question')
      .map(m => ({
        role: m.partyId === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      }));

    const body = {
      contents: [
        ...conversationHistory,
        { role: 'user', parts: [{ text: question }] }
      ],
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      generationConfig: {
        temperature: party.temperature,
        maxOutputTokens: 1000
      }
    };

    const modelName = party.model.includes('/') ? party.model : `gemini-${party.model}`;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${config.googleKey}`;
    return this.http.post<any>(url, body).pipe(
      map(response => ({
        partyId: party.id,
        response: response.candidates[0].content.parts[0].text,
        timestamp: new Date()
      })),
      catchError(error => {
        console.error('Google API error:', error);
        return throwError(() => error);
      })
    );
  }
}
