import { Injectable } from '@angular/core';
import { Observable, firstValueFrom, map } from 'rxjs';
import { DebatePartyService } from './debate-party.service';
import { DebateApiService } from './debate-api.service';
import { DebateApiResponse } from '../models/debate-api-response';
import { DebateMessage } from '../models/debate-message';
import { DebateOrchestrationResponse } from '../models/debate-orchestration-response';
import { DebateParty } from '../models/debate-party';
import { DebateSettings } from '../models/debate-settings';

@Injectable({
  providedIn: 'root'
})
export class DebateOrchestrationService {
  constructor(
    private readonly partyService: DebatePartyService,
    private readonly apiService: DebateApiService
  ) {}

  askQuestion(question: string, settings: DebateSettings): Observable<DebateOrchestrationResponse> {
    return new Observable<DebateOrchestrationResponse>((subscriber) => {
      const cleanQuestion = question.trim();
      const narrator = this.partyService.getNarrator(settings);
      const experts = this.partyService.getExperts(settings);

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
        if (!isCancelled) {
          subscriber.next({
            question: cleanQuestion,
            messages,
            finalAnswer: this.extractFinalAnswer(messages),
            timestamp: new Date()
          });
        }
      };

      const runDebate = async (): Promise<void> => {
        try {
          messages = await firstValueFrom(
            this.askNarratorForOpening(cleanQuestion, messages, narrator, settings)
          );
          emitSnapshot();

          for (let roundNumber = 1; roundNumber <= settings.maxRounds; roundNumber += 1) {
            for (const expert of experts) {
              if (isCancelled) return;

              const expertResponse = await firstValueFrom(
                this.apiService.askParty({
                  party: expert,
                  question: this.buildExpertRoundPrompt(cleanQuestion, roundNumber, settings),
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

            messages = await firstValueFrom(
              this.askNarratorForRoundSummary(cleanQuestion, messages, narrator, roundNumber, settings)
            );
            emitSnapshot();

            if (settings.endOnConsensus && this.hasConsensus(messages)) {
              break;
            }
          }

          messages = await firstValueFrom(
            this.askNarratorForFinalAnswer(cleanQuestion, messages, narrator, settings)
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
    settings: DebateSettings
  ): Observable<DebateMessage[]> {
    return this.apiService.askParty({
      party: narrator,
      question: `
Open the debate.

Question:
${question}

Set the scene in a fun way.

Rules:
- Tell the debaters they must actually take a side.
- Tell them the tone is: ${settings.debateStyle}.
- Tell them banter level is: ${settings.banterLevel}.
- Tell them each response must be max ${settings.responseParagraphs} paragraph(s).
- Do not answer the question yourself.

Keep it short.
      `.trim(),
      messages,
      context: { roundNumber: 0 }
    }).pipe(
      map((response) => [
        ...messages,
        this.toMessage(response, 0, 'clarification')
      ])
    );
  }

  private askNarratorForRoundSummary(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty,
    roundNumber: number,
    settings: DebateSettings
  ): Observable<DebateMessage[]> {
    return this.apiService.askParty({
      party: narrator,
      question: `
Moderate round ${roundNumber}.

Original question:
${question}

Do this:
- Say who is winning the argument so far.
- Say who made the weakest point.
- Call out boring hedging.
- Stir the pot if needed.
- Decide whether consensus exists.

Consensus rule:
End with exactly one of:
CONSENSUS: YES
CONSENSUS: NO

Keep it to max ${settings.responseParagraphs} paragraph(s).
      `.trim(),
      messages,
      context: {
        roundNumber,
        previousSummary: this.extractPreviousSummary(messages)
      }
    }).pipe(
      map((response) => [
        ...messages,
        this.toMessage(response, roundNumber, 'summary')
      ])
    );
  }

  private askNarratorForFinalAnswer(
    question: string,
    messages: DebateMessage[],
    narrator: DebateParty,
    settings: DebateSettings
  ): Observable<DebateMessage[]> {
    return this.apiService.askParty({
      party: narrator,
      question: `
Wrap this up.

Original question:
${question}

Give the final answer.

Rules:
- Actually answer the question.
- Be decisive.
- If prediction is required, make one.
- Mention who made the best point.
- Keep it to max ${settings.responseParagraphs} paragraph(s).
- No corporate nonsense.

Format:

Final call:
[answer]

Why:
[short explanation]

Best point:
[who said what]

Confidence:
[X%]

What could change this:
[short caveat]
      `.trim(),
      messages,
      context: {
        roundNumber: settings.maxRounds,
        previousSummary: this.extractPreviousSummary(messages)
      }
    }).pipe(
      map((response) => [
        ...messages,
        this.toMessage(response, settings.maxRounds + 1, 'final')
      ])
    );
  }

  private buildExpertRoundPrompt(
    question: string,
    roundNumber: number,
    settings: DebateSettings
  ): string {
    if (roundNumber === 1) {
      return `
Question:
${question}

Give your actual opinion.

Rules:
- Take a side.
- Be fun and human.
- Max ${settings.responseParagraphs} paragraph(s).
- Debate style: ${settings.debateStyle}.
- Banter level: ${settings.banterLevel}.
- Humour level: ${settings.humourLevel}.
- If unsure, give probabilities.
- End with "My call: ..." and "Confidence: X%".
      `.trim();
    }

    return `
Round ${roundNumber}.

Original question:
${question}

Respond to the other debaters.

Rules:
- Disagree directly where needed.
- Say who you think is wrong.
- Defend your position.
- If someone changed your mind, admit it.
- Max ${settings.responseParagraphs} paragraph(s).
- End with "My call: ..." and "Confidence: X%".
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
    return [...messages].reverse().find(message => message.messageType === 'summary')?.content;
  }

  private hasConsensus(messages: DebateMessage[]): boolean {
    return [...messages]
      .reverse()
      .find(message => message.messageType === 'summary')
      ?.content.includes('CONSENSUS: YES') ?? false;
  }

  private extractFinalAnswer(messages: DebateMessage[]): string {
    return [...messages]
      .reverse()
      .find(message => message.messageType === 'final')
      ?.content ?? '';
  }
}