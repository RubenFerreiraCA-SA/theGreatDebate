import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { DebateDisplayMessage } from '../models/debate-message-display';
import { DebateMessage } from '../models/debate-message';
import { DebateResponse } from '../models/debate-response';
import { DebateSettings } from '../models/debate-settings';
import { DebateOrchestrationService } from './debate-orchestration.service';
import { DebatePartyService } from './debate-party.service';

@Injectable({
  providedIn: 'root'
})
export class DebateService {
  constructor(
    private readonly orchestrationService: DebateOrchestrationService,
    private readonly partyService: DebatePartyService
  ) {}

  askQuestion(question: string, settings: DebateSettings): Observable<DebateResponse> {
    return this.orchestrationService.askQuestion(question, settings).pipe(
      map(response => ({
        question: response.question,
        response: response.finalAnswer,
        messages: response.messages.map(message =>
          this.toDisplayMessage(message, settings)
        ),
        timestamp: response.timestamp
      }))
    );
  }

  private toDisplayMessage(
    message: DebateMessage,
    settings: DebateSettings
  ): DebateDisplayMessage {
    if (message.partyId === 'user') {
      return {
        ...message,
        displayName: '👤 User',
        modelInfo: ''
      };
    }

    const party = this.partyService.getPartyById(message.partyId, settings);

    return {
      ...message,
      displayName: party?.displayName ?? message.partyId,
      modelInfo: party ? `${party.provider} / ${party.model}` : ''
    };
  }
}