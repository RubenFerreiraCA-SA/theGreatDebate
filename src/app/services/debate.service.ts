import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { DebateOrchestrationService } from './debate-orchestration.service';
import { DebatePartyService } from './debate-party.service';
import { DebateMessage } from '../models/debate-message';
import { DebateDisplayMessage } from '../models/debate-message-display';
import { DebateResponse } from '../models/debate-response';

@Injectable({
  providedIn: 'root'
})
export class DebateService {
  constructor(
    private readonly orchestrationService: DebateOrchestrationService,
    private readonly partyService: DebatePartyService
  ) {}

  askQuestion(question: string): Observable<DebateResponse> {
    return this.orchestrationService.askQuestion(question).pipe(
      map(response => ({
        question: response.question,
        response: response.finalAnswer,
        messages: response.messages.map((message: DebateMessage) =>
          this.toDisplayMessage(message)
        ),
        timestamp: response.timestamp
      }))
    );
  }

  private toDisplayMessage(message: DebateMessage): DebateDisplayMessage {
    if (message.partyId === 'user') {
      return {
        ...message,
        displayName: '👤 User',
        modelInfo: ''
      };
    }

    const party = this.partyService.getPartyById(message.partyId);

    return {
      ...message,
      displayName: party?.displayName ?? message.partyId,
      modelInfo: party ? `${party.provider} / ${party.model}` : ''
    };
  }
}