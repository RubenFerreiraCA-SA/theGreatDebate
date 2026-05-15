import { Injectable } from '@angular/core';
import { Observable, firstValueFrom, map } from 'rxjs';
import { DebatePartyService } from './debate-party.service';
import { DebateApiService } from './debate-api.service';
import { DebateApiResponse } from '../models/debate-api-response';
import { DebateMessage } from '../models/debate-message';
import { DebateOrchestrationResponse } from '../models/debate-orchestration-response';
import { DebateParty } from '../models/debate-party';

const MAX_ROUNDS = 3;

@Injectable({
  providedIn: 'root',
})
export class DebateOrchestrationService {
  constructor(
    private readonly partyService: DebatePartyService,
    private readonly apiService: DebateApiService,
  ) {}

  askQuestion(question: string): Observable<DebateOrchestrationResponse> {
    return new Observable<DebateOrchestrationResponse>((subscriber) => {
      const cleanQuestion = question.trim();
      const narrator = this.partyService.getNarrator();
      const experts = this.partyService.getExperts();

      let messages: DebateMessage[] = [
        {
          partyId: 'user',
          content: cleanQuestion,
          round: 0,
          messageType: 'question',
          timestamp: new Date(),
        },
      ];

      let isCancelled = false;

      const emitSnapshot = (): void => {
        if (isCancelled) {
          return;
        }

        subscriber.next({
          question: cleanQuestion,
          messages,
          finalAnswer: this.extractFinalAnswer(messages),
          timestamp: new Date(),
        });
      };

      const runDebate = async (): Promise<void> => {
        try {
          messages = await firstValueFrom(
            this.askNarratorForOpening(cleanQuestion, messages, narrator),
          );
          emitSnapshot();

          for (
            let roundNumber = 1;
            roundNumber <= MAX_ROUNDS;
            roundNumber += 1
          ) {
            for (const expert of experts) {
              if (isCancelled) {
                return;
              }

              const expertResponse = await firstValueFrom(
                this.apiService.askParty({
                  party: expert,
                  question: this.buildExpertPrompt(cleanQuestion, roundNumber),
                  messages,
                  context: {
                    roundNumber,
                    previousSummary: this.extractPreviousSummary(messages),
                  },
                }),
              );

              messages = [
                ...messages,
                this.toMessage(expertResponse, roundNumber, 'answer'),
              ];
              emitSnapshot();
            }

            if (isCancelled) {
              return;
            }

            messages = await firstValueFrom(
              this.askNarratorForRoundSummary(
                cleanQuestion,
                messages,
                narrator,
                roundNumber,
              ),
            );
            emitSnapshot();
          }

          if (isCancelled) {
            return;
          }

          messages = await firstValueFrom(
            this.askNarratorForFinalAnswer(cleanQuestion, messages, narrator),
          );
          emitSnapshot();

          subscriber.complete();
        } catch (error) {
          if (!isCancelled) {
            subscriber.error(error);
          }
        }
      };

      void runDebate();

      return () => {
        isCancelled = true;
      };
    });
  }

  private askNarratorForOpening(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty,
  ): Observable<DebateMessage[]> {
    return this.apiService
      .askParty({
        party: narrator,
        question: `
Open the dinner-table debate.

User question:
${question}

Your job:
- reframe the question in plain English
- tell the experts they must take a side
- tell them to give probabilities if needed
- do NOT answer the question yourself

Keep it short. Sound like a sharp host, not a lecturer.
      `.trim(),
        messages,
        context: { roundNumber: 0 },
      })
      .pipe(
        map((response) => [
          ...messages,
          this.toMessage(response, 0, 'clarification'),
        ]),
      );
  }

  private askNarratorForRoundSummary(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty,
    roundNumber: number,
  ): Observable<DebateMessage[]> {
    return this.apiService
      .askParty({
        party: narrator,
        question: `
You're moderating the dinner-table debate.

Original question:
${question}

Your job:
- call out the strongest argument
- call out the weakest argument
- point out who is dodging
- stir the debate a little
- force people to commit
- keep things fun and sharp

Tone:
- witty
- conversational
- slightly spicy
- intelligent but casual

No academic summaries.
No corporate language.

End with:
NEXT ROUND FOCUS: [one sentence]
      `.trim(),
        messages,
        context: {
          roundNumber,
          previousSummary: this.extractPreviousSummary(messages),
        },
      })
      .pipe(
        map((response) => [
          ...messages,
          this.toMessage(response, roundNumber, 'summary'),
        ]),
      );
  }

  private askNarratorForFinalAnswer(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty,
  ): Observable<DebateMessage[]> {
    return this.apiService
      .askParty({
        party: narrator,
        question: `
Alright, wrap this up.

Original question:
${question}

Give the FINAL CALL.

Tone:
- conversational
- witty
- intelligent but casual
- like the host at the end of a great dinner debate

Rules:
- actually answer the question
- don't hedge endlessly
- if needed, give probabilities
- mention who made the best point
- sound human

Format:

Final call:
[actual answer]

Why I'm landing there:
[short explanation]

Best point of the debate:
[who said what]

Confidence level:
[X%]

What could change my mind:
[short caveat]
      `.trim(),
        messages,
        context: {
          roundNumber: MAX_ROUNDS,
          previousSummary: this.extractPreviousSummary(messages),
        },
      })
      .pipe(
        map((response) => [
          ...messages,
          this.toMessage(response, MAX_ROUNDS + 1, 'final'),
        ]),
      );
  }

  private buildExpertPrompt(question: string, roundNumber: number): string {
    if (roundNumber === 1) {
      return `
User question:
${question}

Alright, give your actual opinion.

Rules:
- take a side
- don't hedge endlessly
- don't sound like a textbook
- talk like a smart person at dinner
- challenge assumptions
- make predictions if needed
- if uncertain, give probabilities
- keep it conversational and punchy

Important:
- no boring summaries
- no "there are many factors"
- no generic safe answer

End with:
My call: ...
Confidence: X%
    `.trim();
    }

    return `
Round ${roundNumber}.

Original question:
${question}

Now respond to the OTHER experts.

Your job:
- disagree directly where needed
- say whose argument is weak
- defend your position
- if someone changed your mind, admit it
- don't become polite and vague
- keep it lively and conversational

This should feel like smart friends arguing over dinner.

End with:
My call: ...
Confidence: X%
  `.trim();
  }

  private toMessage(
    response: DebateApiResponse,
    round: number,
    messageType: DebateMessage['messageType'],
  ): DebateMessage {
    return {
      partyId: response.partyId,
      content: response.response,
      round,
      messageType,
      timestamp: new Date(response.timestamp),
    };
  }

  private extractPreviousSummary(
    messages: DebateMessage[],
  ): string | undefined {
    return [...messages]
      .reverse()
      .find((message) => message.messageType === 'summary')?.content;
  }

  private extractFinalAnswer(messages: DebateMessage[]): string {
    return (
      [...messages].reverse().find((message) => message.messageType === 'final')
        ?.content ?? ''
    );
  }
}
