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
  providedIn: 'root'
})
export class DebateOrchestrationService {
  constructor(
    private readonly partyService: DebatePartyService,
    private readonly apiService: DebateApiService
  ) {}

  askQuestion(question: string): Observable<DebateOrchestrationResponse> {
    return new Observable<DebateOrchestrationResponse>(subscriber => {
      const cleanQuestion = question.trim();
      const narrator = this.partyService.getNarrator();
      const experts = this.partyService.getExperts();

      let messages: DebateMessage[] = [
        {
          partyId: 'user',
          content: cleanQuestion,
          round: 0,
          messageType: 'question',
          timestamp: new Date()
        }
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
          timestamp: new Date()
        });
      };

      const runDebate = async (): Promise<void> => {
        try {
          messages = await firstValueFrom(
            this.askNarratorForOpening(cleanQuestion, messages, narrator)
          );
          emitSnapshot();

          for (let roundNumber = 1; roundNumber <= MAX_ROUNDS; roundNumber += 1) {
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
                    previousSummary: this.extractPreviousSummary(messages)
                  }
                })
              );

              messages = [
                ...messages,
                this.toMessage(expertResponse, roundNumber, 'answer')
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
                roundNumber
              )
            );
            emitSnapshot();
          }

          if (isCancelled) {
            return;
          }

          messages = await firstValueFrom(
            this.askNarratorForFinalAnswer(cleanQuestion, messages, narrator)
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
    narrator: DebateParty
  ): Observable<DebateMessage[]> {
    return this.apiService.askParty({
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
      context: { roundNumber: 0 }
    }).pipe(
      map(response => [
        ...messages,
        this.toMessage(response, 0, 'clarification')
      ])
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
You are moderating round ${roundNumber} of the debate.

Original question:
${question}

Do this:
1. Name who made the strongest argument.
2. Name who made the weakest argument.
3. Point out the biggest disagreement.
4. Force the next round to focus on the real conflict.
5. If people are hedging, call it out.

Tone:
Dinner-table host. Smart, direct, slightly spicy. No academic summary.

End with:
NEXT ROUND FOCUS: [one sentence]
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
Make the final call.

Original question:
${question}

Use the debate transcript.

Rules:
- Give a clear answer.
- If it is a prediction, make the prediction.
- Give probabilities if useful.
- Do not say "it is too early to tell" unless that is genuinely the strongest conclusion.
- Do not produce corporate waffle.
- Do not over-caveat.
- Sound like an intelligent person at dinner giving the final judgement.

Format:

Final call:
[Clear answer]

Why:
[Short explanation]

Who had the strongest argument:
[Name + why]

Probability / confidence:
[Give percentage or ranking]

What could change the answer:
[Short caveat]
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
Answer the user's question from your assigned perspective.

User question:
${question}

Rules:
- Take a clear position.
- Do not be neutral.
- Do not write an essay.
- Speak like a smart person at dinner.
- If uncertain, give probabilities.
- Say what the others are likely to get wrong.
- End with "My call: ..." and "Confidence: X%".
      `.trim();
    }

    return `
This is round ${roundNumber}.

Original question:
${question}

Review what the others said.

Your job:
- directly challenge at least one other expert
- say who you agree with and who you think is wrong
- update your position only if their argument genuinely changed your mind
- do not hedge
- make a clear call again
- end with "My call: ..." and "Confidence: X%".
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

  private extractFinalAnswer(messages: DebateMessage[]): string {
    return [...messages]
      .reverse()
      .find(message => message.messageType === 'final')?.content
      ?? '';
  }
}