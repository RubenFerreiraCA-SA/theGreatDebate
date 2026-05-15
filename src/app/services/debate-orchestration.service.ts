import { Injectable } from '@angular/core';
import { Observable, concatMap, from, map, of, toArray } from 'rxjs';
import { DebatePartyService } from './debate-party.service';
import { DebateApiService } from './debate-api.service';
import { DebateApiResponse } from '../models/debate-api-response';
import { DebateMessage } from '../models/debate-message';
import { DebateOrchestrationResponse } from '../models/debate-orchestration-response';
import { DebateParty } from '../models/debate-party';

const MAX_ROUNDS = 3;

@Injectable({
  providedIn: 'root'
})
export class DebateOrchestrationService {
  constructor(
    private readonly partyService: DebatePartyService,
    private readonly apiService: DebateApiService
  ) {}

  askQuestion(question: string): Observable<DebateOrchestrationResponse> {
    const cleanQuestion = question.trim();
    const narrator = this.partyService.getNarrator();
    const experts = this.partyService.getExperts();

    const initialMessages: DebateMessage[] = [
      {
        partyId: 'user',
        content: cleanQuestion,
        round: 0,
        messageType: 'question',
        timestamp: new Date()
      }
    ];

    return this.askNarratorForClarification(
      cleanQuestion,
      initialMessages,
      narrator
    ).pipe(
      concatMap(messages =>
        this.performRound(cleanQuestion, messages, experts, narrator, 1)
      ),
      concatMap(messages =>
        this.askNarratorForFinalAnswer(cleanQuestion, messages, narrator)
      ),
      map(messages => ({
        question: cleanQuestion,
        messages,
        finalAnswer: this.extractFinalAnswer(messages),
        timestamp: new Date()
      }))
    );
  }

  private askNarratorForClarification(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty
  ): Observable<DebateMessage[]> {
    return this.apiService.askParty({
      party: narrator,
      question: `
Clarify the user's question for the expert panel.

User question:
${question}

Return:
1. Core question
2. Key assumptions to test
3. What the experts must resolve
      `.trim(),
      messages,
      context: { roundNumber: 0 }
    }).pipe(
      map(response => [
        ...messages,
        this.toMessage(response, 0, 'clarification')
      ])
    );
  }

  private performRound(
    originalQuestion: string,
    messages: DebateMessage[],
    experts: DebateParty[],
    narrator: DebateParty,
    roundNumber: number
  ): Observable<DebateMessage[]> {
    if (roundNumber > MAX_ROUNDS) {
      return of(messages);
    }

    return from(experts).pipe(
      concatMap(expert =>
        this.apiService.askParty({
          party: expert,
          question: this.buildExpertPrompt(originalQuestion, roundNumber),
          messages,
          context: {
            roundNumber,
            previousSummary: this.extractPreviousSummary(messages)
          }
        }).pipe(
          map(response => this.toMessage(response, roundNumber, 'answer'))
        )
      ),
      toArray(),
      concatMap(expertMessages => {
        const messagesWithExperts = [...messages, ...expertMessages];

        return this.askNarratorForRoundSummary(
          originalQuestion,
          messagesWithExperts,
          narrator,
          roundNumber
        );
      }),
      concatMap(messagesWithSummary => {
        if (
          this.hasConsensus(messagesWithSummary) ||
          roundNumber >= MAX_ROUNDS
        ) {
          return of(messagesWithSummary);
        }

        return this.performRound(
          originalQuestion,
          messagesWithSummary,
          experts,
          narrator,
          roundNumber + 1
        );
      })
    );
  }

  private askNarratorForRoundSummary(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty,
    roundNumber: number
  ): Observable<DebateMessage[]> {
    return this.apiService.askParty({
      party: narrator,
      question: `
Summarise round ${roundNumber}.

Original question:
${question}

Return:
1. Points of agreement
2. Points of disagreement
3. Weak assumptions
4. Whether consensus exists
5. If no consensus, what the next round must resolve

End with one of these exact lines:
CONSENSUS: YES
CONSENSUS: NO
      `.trim(),
      messages,
      context: {
        roundNumber,
        previousSummary: this.extractPreviousSummary(messages)
      }
    }).pipe(
      map(response => [
        ...messages,
        this.toMessage(response, roundNumber, 'summary')
      ])
    );
  }

  private askNarratorForFinalAnswer(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty
  ): Observable<DebateMessage[]> {
    return this.apiService.askParty({
      party: narrator,
      question: `
Produce the final collective answer.

Original question:
${question}

Use the debate transcript.
Do not pretend there was agreement if there was not.
Clearly state:
1. Final answer
2. Why the panel reached it
3. Remaining caveats
4. Practical recommendation
      `.trim(),
      messages,
      context: {
        roundNumber: MAX_ROUNDS,
        previousSummary: this.extractPreviousSummary(messages)
      }
    }).pipe(
      map(response => [
        ...messages,
        this.toMessage(response, MAX_ROUNDS + 1, 'final')
      ])
    );
  }

  private buildExpertPrompt(question: string, roundNumber: number): string {
    if (roundNumber === 1) {
      return `
Answer the user's question from your assigned expert perspective.

User question:
${question}

Be concise, but give enough reasoning to support your position.
      `.trim();
    }

    return `
Review the previous debate and revise your position if needed.

Original question:
${question}

Focus only on unresolved disagreements.
State whether you agree with the emerging consensus or still object.
      `.trim();
  }

  private toMessage(
    response: DebateApiResponse,
    round: number,
    messageType: DebateMessage['messageType']
  ): DebateMessage {
    return {
      partyId: response.partyId,
      content: response.response,
      round,
      messageType,
      timestamp: new Date(response.timestamp)
    };
  }

  private extractPreviousSummary(messages: DebateMessage[]): string | undefined {
    return [...messages]
      .reverse()
      .find(message => message.messageType === 'summary')?.content;
  }

  private hasConsensus(messages: DebateMessage[]): boolean {
    const lastSummary = [...messages]
      .reverse()
      .find(message => message.messageType === 'summary');

    return lastSummary?.content.includes('CONSENSUS: YES') ?? false;
  }

  private extractFinalAnswer(messages: DebateMessage[]): string {
    return [...messages]
      .reverse()
      .find(message => message.messageType === 'final')?.content
      ?? 'No final answer was generated.';
  }
}