import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { DebateOrchestrationService } from './debate-orchestration.service';
import { DebateMessage } from './debate.models';

export interface DebateResponse {
  question: string;
  response: string;
  messages: (DebateMessage & { displayName: string; modelInfo: string })[];
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class DebateService {
  private readonly partyInfo: Record<string, { displayName: string; model: string }> = {
    'narrator': { displayName: '🎤 Narrator', model: 'GPT-4 Turbo' },
    'systems-expert': { displayName: '🏗️ Systems Expert', model: 'Claude 3 Haiku' },
    'challenger-expert': { displayName: '⚡ Challenger Expert', model: 'Gemini 1.5 Flash' },
    'operator-expert': { displayName: '🔧 Practical Operator', model: 'GPT-4 Turbo' }
  };

  constructor(
    private readonly orchestrationService: DebateOrchestrationService
  ) { }

  /**
   * Submits a question to the multi-round debate orchestration
   * @param question The question to pose
   * @returns Observable of the debate response
   */
  askQuestion(question: string): Observable<DebateResponse> {
    return this.orchestrationService.askQuestion(question).pipe(
      map(orchestrationResponse => ({
        question: orchestrationResponse.question,
        response: orchestrationResponse.finalAnswer || orchestrationResponse.messages.at(-1)?.content || 'No response generated',
        messages: orchestrationResponse.messages.map(msg => {
          const partyInfo = this.partyInfo[msg.partyId] || { displayName: msg.partyId, model: '' };
          return {
            ...msg,
            displayName: partyInfo.displayName,
            modelInfo: partyInfo.model
          };
        }),
        timestamp: orchestrationResponse.timestamp
      }))
    );
  }
}
