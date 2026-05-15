import { Injectable } from '@angular/core';
import { Observable, of, concatMap, from, map, reduce, toArray } from 'rxjs';
import {
  DebateMessage,
  DebateApiResponse,
  DebateSession,
  DebateRound,
  RoundSummary
} from './debate.models';
import { DebatePartyService } from './debate-party.service';
import { DebateApiService } from './debate-api-service';

const MAX_ROUNDS = 5;
const CONSENSUS_THRESHOLD = 0.8;

export interface DebateResponse {
  question: string;
  messages: DebateMessage[];
  finalAnswer?: string;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class DebateOrchestrationService {
  constructor(
    private readonly partyService: DebatePartyService,
    private readonly apiService: DebateApiService
  ) {}

  /**
   * Orchestrates a multi-round debate to reach consensus
   * 1. Narrator clarifies the question
   * 2. In each round:
   *    - Each expert provides their view
   *    - Narrator summarizes consensus/disagreements
   *    - If consensus reached, stop
   *    - If not, narrator asks follow-up question for next round
   */
  askQuestion(question: string): Observable<DebateResponse> {
    const narrator = this.partyService.getNarrator();
    const experts = this.partyService.getExperts();

    const initialMessages: DebateMessage[] = [
      {
        partyId: 'user',
        content: question,
        messageType: 'question',
        round: 0,
        timestamp: new Date()
      }
    ];

    // Step 1: Get narrator clarification
    return this.apiService.askParty({
      party: narrator,
      question,
      messages: initialMessages,
      context: {
        roundNumber: 0
      }
    }).pipe(
      concatMap(clarificationResponse => {
        const clarificationMessage: DebateMessage = {
          partyId: narrator.id,
          content: clarificationResponse.response,
          messageType: 'clarification',
          round: 0,
          timestamp: clarificationResponse.timestamp
        };

        const messagesAfterClarification = [
          ...initialMessages,
          clarificationMessage
        ];

        // Step 2: Begin iterative rounds of debate
        return this.performDebateRounds(
          question,
          messagesAfterClarification,
          experts,
          narrator,
          1
        ).pipe(
          map(finalMessages => ({
            question,
            messages: finalMessages,
            finalAnswer: this.extractFinalConsensus(finalMessages),
            timestamp: new Date()
          }))
        );
      })
    );
  }

  private performDebateRounds(
    question: string,
    messages: DebateMessage[],
    experts: any[],
    narrator: any,
    roundNumber: number
  ): Observable<DebateMessage[]> {
    if (roundNumber > MAX_ROUNDS) {
      return of(messages);
    }

    // Get responses from all experts for this round
    return from(experts).pipe(
      concatMap(expert =>
        this.apiService.askParty({
          party: expert,
          question,
          messages,
          context: {
            roundNumber
          }
        }).pipe(
          map(response => this.toMessage(response, roundNumber, 'answer'))
        )
      ),
      toArray(),
      concatMap(expertResponses => {
        // All expert responses collected, now get narrator summary
        const messagesWithResponses = [...messages, ...expertResponses];

        return this.apiService.askParty({
          party: narrator,
          question,
          messages: messagesWithResponses,
          context: {
            roundNumber,
            previousSummary: this.extractPreviousSummary(messages)
          }
        }).pipe(
          concatMap(summaryResponse => {
            const summaryMessage: DebateMessage = {
              partyId: narrator.id,
              content: summaryResponse.response,
              messageType: 'summary',
              round: roundNumber,
              timestamp: summaryResponse.timestamp
            };

            const messagesWithSummary = [
              ...messagesWithResponses,
              summaryMessage
            ];

            // Check if consensus is reached
            if (this.isConsensusReached(summaryMessage.content)) {
              return of(messagesWithSummary);
            }

            // If not, get next round question from narrator
            return this.apiService.askParty({
              party: narrator,
              question: `Based on the discussion, what is the key question to resolve disagreement? Keep it focused and specific.`,
              messages: messagesWithSummary,
              context: {
                roundNumber
              }
            }).pipe(
              concatMap(nextQuestionResponse => {
                const nextQuestionMessage: DebateMessage = {
                  partyId: narrator.id,
                  content: nextQuestionResponse.response,
                  messageType: 'question',
                  round: roundNumber,
                  timestamp: nextQuestionResponse.timestamp
                };

                const messagesWithNextQuestion = [
                  ...messagesWithSummary,
                  nextQuestionMessage
                ];

                // Recurse for next round
                return this.performDebateRounds(
                  nextQuestionMessage.content,
                  messagesWithNextQuestion,
                  this.partyService.getExperts(),
                  narrator,
                  roundNumber + 1
                );
              })
            );
          })
        );
      })
    );
  }

  private toMessage(
    response: DebateApiResponse,
    round: number,
    messageType: 'answer' | 'summary' | 'question' | 'clarification' = 'answer'
  ): DebateMessage {
    return {
      partyId: response.partyId,
      content: response.response,
      round,
      messageType,
      timestamp: response.timestamp
    };
  }

  private isConsensusReached(summaryContent: string): boolean {
    // Simple heuristic: check for keywords indicating consensus
    const consensusKeywords = [
      'unanimous',
      'all agree',
      'complete agreement',
      'consensus',
      'agreed',
      'all three'
    ];

    const lowerContent = summaryContent.toLowerCase();
    return consensusKeywords.some(keyword => lowerContent.includes(keyword));
  }

  private extractPreviousSummary(messages: DebateMessage[]): string | undefined {
    const lastSummary = [...messages]
      .reverse()
      .find(m => m.messageType === 'summary');

    return lastSummary?.content;
  }

  private extractFinalConsensus(messages: DebateMessage[]): string {
    // Get the last summary or answer as the final consensus
    const lastMessage = [...messages].reverse().find(
      m => m.messageType === 'summary' || m.messageType === 'answer'
    );

    return lastMessage?.content || 'Debate complete with multiple perspectives.';
  }
}