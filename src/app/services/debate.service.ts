import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { DebateOrchestrationService } from './debate-orchestration.service';

export interface DebateResponse {
  question: string;
  response: string;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class DebateService {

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
        timestamp: orchestrationResponse.timestamp
      }))
    );
  }
}
