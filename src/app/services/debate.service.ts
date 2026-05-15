import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

export interface DebateResponse {
  question: string;
  response: string;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class DebateService {

  constructor() { }

  /**
   * Submits a question to the API and returns the response
   * @param question The question to pose
   * @returns Observable of the debate response
   */
  askQuestion(question: string): Observable<DebateResponse> {
    // TODO: Replace with actual API call
    const mockResponse: DebateResponse = {
      question: question,
      response: 'API response will be implemented here',
      timestamp: new Date()
    };
    return of(mockResponse).pipe(delay(500));
  }
}
