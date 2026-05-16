import { Injectable } from '@angular/core';
import { Observable, firstValueFrom, from } from 'rxjs';
import { DebateApiService } from './debate-api.service';
import { DebatePartyService } from './debate-party.service';
import { DebateMessage } from '../models/debate-message';
import { DebateOrchestrationResponse } from '../models/debate-orchestration-response';
import { DebateParty } from '../models/debate-party';
import { DebateSettings } from '../models/debate-settings';

@Injectable({
  providedIn: 'root'
})
export class DebateOrchestrationService {
  constructor(
    private readonly debateApiService: DebateApiService,
    private readonly partyService: DebatePartyService
  ) {}

  askQuestion(question: string, settings: DebateSettings): Observable<DebateOrchestrationResponse> {
    return from(this.runDebate(question.trim(), this.normaliseSettings(settings)));
  }

  private async runDebate(question: string, settings: DebateSettings): Promise<DebateOrchestrationResponse> {
    const messages: DebateMessage[] = [
      {
        partyId: 'user',
        content: question,
        round: 0,
        messageType: 'question',
        timestamp: new Date()
      }
    ];

    const narrator = this.partyService.getNarrator(settings);
    const experts = this.partyService.getExperts(settings);
    const modeLabel = this.getModeLabel(settings.debateMode);

    await this.askNarrator({
      narrator,
      question,
      settings,
      messages,
      roundNumber: 0,
      prompt: this.buildOpeningNarratorPrompt(question, settings, experts, modeLabel),
      messageType: 'clarification'
    });

    for (let roundNumber = 1; roundNumber <= settings.maxRounds; roundNumber += 1) {
      for (const expert of experts) {
        await this.askDebater({
          expert,
          experts,
          question,
          settings,
          messages,
          roundNumber,
          modeLabel
        });
      }

      const isFinalRound = roundNumber === settings.maxRounds;

      await this.askNarrator({
        narrator,
        question,
        settings,
        messages,
        roundNumber,
        prompt: isFinalRound
          ? this.buildFinalNarratorPrompt(question, settings, experts, messages)
          : this.buildRoundNarratorPrompt(question, settings, experts, messages, roundNumber),
        messageType: isFinalRound ? 'final' : 'summary'
      });

      if (!isFinalRound && settings.endOnConsensus && this.hasConsensusSignal(messages)) {
        await this.askNarrator({
          narrator,
          question,
          settings,
          messages,
          roundNumber,
          prompt: this.buildEarlyConsensusPrompt(question, settings, experts, messages),
          messageType: 'final'
        });

        break;
      }
    }

    const finalAnswer = [...messages]
      .reverse()
      .find(message => message.partyId === 'narrator' && message.messageType === 'final')
      ?.content ?? '';

    return {
      question,
      messages,
      finalAnswer,
      timestamp: new Date()
    };
  }

  private async askDebater(args: {
    expert: DebateParty;
    experts: DebateParty[];
    question: string;
    settings: DebateSettings;
    messages: DebateMessage[];
    roundNumber: number;
    modeLabel: string;
  }): Promise<void> {
    const prompt = this.buildDebaterTurnPrompt(
      args.modeLabel,
      args.question,
      args.roundNumber,
      args.settings,
      args.expert,
      args.experts,
      args.messages
    );

    const response = await firstValueFrom(
      this.debateApiService.askParty({
        party: {
          ...args.expert,
          systemPrompt: `${args.expert.systemPrompt}\n\nCurrent turn instruction:\n${prompt}`
        },
        question: args.question,
        messages: args.messages,
        context: {
          roundNumber: args.roundNumber,
          previousSummary: this.buildConversationBrief(args.messages, args.expert.id)
        }
      })
    );

    args.messages.push({
      partyId: args.expert.id,
      content: response.response,
      round: args.roundNumber,
      messageType: 'answer',
      timestamp: new Date(response.timestamp ?? new Date())
    });
  }

  private async askNarrator(args: {
    narrator: DebateParty;
    question: string;
    settings: DebateSettings;
    messages: DebateMessage[];
    roundNumber: number;
    prompt: string;
    messageType: DebateMessage['messageType'];
  }): Promise<void> {
    const response = await firstValueFrom(
      this.debateApiService.askParty({
        party: {
          ...args.narrator,
          systemPrompt: `${args.narrator.systemPrompt}\n\nCurrent host instruction:\n${args.prompt}`
        },
        question: args.question,
        messages: args.messages,
        context: {
          roundNumber: args.roundNumber,
          previousSummary: this.buildConversationBrief(args.messages)
        }
      })
    );

    args.messages.push({
      partyId: 'narrator',
      content: response.response,
      round: args.roundNumber,
      messageType: args.messageType,
      timestamp: new Date(response.timestamp ?? new Date())
    });
  }

  private buildOpeningNarratorPrompt(
    question: string,
    settings: DebateSettings,
    experts: DebateParty[],
    modeLabel: string
  ): string {
    return `
Open the debate naturally.

Debate mode: ${modeLabel}
Debate question: ${question}
Debaters: ${this.buildDebaterRoster(experts)}

Your job:
- Welcome the room briefly.
- Frame the question in one clear sentence.
- Set useful criteria for the debate without answering it yourself.
- Tell the debaters that they must engage each other by name and work toward a consensus.
- For standard debate: remind them to prove why their own view is strongest.
- For direct argument: remind them to attack the weakest reasoning from other debaters directly.
- Maximum ${settings.responseParagraphs} paragraph(s).
    `.trim();
  }

  private buildDebaterTurnPrompt(
    modeLabel: string,
    question: string,
    roundNumber: number,
    settings: DebateSettings,
    currentExpert: DebateParty,
    experts: DebateParty[],
    messages: DebateMessage[]
  ): string {
    const otherDebaters = this.buildOpposingDebaterRoster(currentExpert, experts);
    const previousDebaterBrief = this.buildDebaterBrief(messages, currentExpert.id);
    const latestNarratorInsight = this.getLatestNarratorInsight(messages);
    const isOpeningPosition = !previousDebaterBrief;

    if (isOpeningPosition) {
      return `
${modeLabel}. Round ${roundNumber}.

Debate question:
${question}

You are ${currentExpert.displayName}.

Other debaters:
${otherDebaters || 'None'}

Latest narrator framing:
${latestNarratorInsight || 'None yet'}

Your job:
- Answer the debate question directly.
- Pick a clear position.
- Define your criteria briefly, then make your call.
- Make a strong opening argument that later debaters can challenge.
- Do not attack the wording of the question.
- Do not say the question is vague, subjective, lazy, meaningless, or impossible.
- Do not attack the narrator, host, or judge.
- Sound conversational, not like a formal essay.
- Max ${settings.responseParagraphs} paragraph(s).
- End with "My call: ..." and "Confidence: X%".
      `.trim();
    }

    return `
${modeLabel}. Round ${roundNumber}.

Debate question:
${question}

You are ${currentExpert.displayName}.

Other debaters:
${otherDebaters}

Latest narrator insight:
${latestNarratorInsight || 'None yet'}

Previous debater positions:
${previousDebaterBrief}

Your job:
- Respond to the actual conversation, not just the original question.
- Address at least one debater by name.
- If agreeing, say exactly what you accept and why.
- If disagreeing, say exactly which point fails and why.
- Respect the narrator's insight: either build on the common ground or address the disagreement they identified.
- ${this.getModeInstruction(settings.debateMode)}
- You may change your view if another debater made a stronger argument, but explain the shift.
- Try to move the group closer to a common consensus that still includes your strongest point.
- Do not attack the question, narrator, host, or judge.
- Keep it sharp, natural, and conversational.
- Max ${settings.responseParagraphs} paragraph(s).
- End with "My call: ..." and "Confidence: X%".
    `.trim();
  }

  private buildRoundNarratorPrompt(
    question: string,
    settings: DebateSettings,
    experts: DebateParty[],
    messages: DebateMessage[],
    roundNumber: number
  ): string {
    return `
Synthesize round ${roundNumber} of the debate.

Debate question:
${question}

Debaters:
${this.buildDebaterRoster(experts)}

Conversation so far:
${this.buildConversationBrief(messages)}

Your job:
- Name the strongest argument so far and who made it.
- Name at least one place of common ground.
- Name at least one direct disagreement between specific debaters.
- Tell the debaters what exact tension must be resolved next.
- Do not make your own fresh argument.
- Do not end the debate yet unless consensus is already obvious.
- Maximum ${settings.responseParagraphs} paragraph(s).
    `.trim();
  }

  private buildFinalNarratorPrompt(
    question: string,
    settings: DebateSettings,
    experts: DebateParty[],
    messages: DebateMessage[]
  ): string {
    return `
Close the debate with a final consensus judgment.

Debate question:
${question}

Debaters:
${this.buildDebaterRoster(experts)}

Full debate brief:
${this.buildConversationBrief(messages)}

Your job:
- State whether the group reached consensus, partial consensus, or no consensus.
- Identify the common ground.
- Identify the remaining disagreement, if any.
- Explain which argument should shape the final answer and why.
- Give a clear final consensus answer in plain language.
- Credit debaters by name for the points that survived the debate.
- Do not introduce a new argument that no debater made.
- Maximum ${settings.responseParagraphs} paragraph(s).
    `.trim();
  }

  private buildEarlyConsensusPrompt(
    question: string,
    settings: DebateSettings,
    experts: DebateParty[],
    messages: DebateMessage[]
  ): string {
    return `
The room appears to be converging. Close the debate early only if the consensus is genuinely clear.

Debate question:
${question}

Debaters:
${this.buildDebaterRoster(experts)}

Conversation so far:
${this.buildConversationBrief(messages)}

Your job:
- State the consensus clearly.
- Mention the strongest remaining caveat if one exists.
- Credit the debaters whose arguments formed the consensus.
- Do not introduce a new argument.
- Maximum ${settings.responseParagraphs} paragraph(s).
    `.trim();
  }

  private getModeLabel(mode: DebateSettings['debateMode']): string {
    const map: Record<DebateSettings['debateMode'], string> = {
      'standard-debate': 'Standard debate',
      'direct-argument': 'Direct argument',
      'royal-rumble': 'Royal rumble'
    };

    return map[mode];
  }

  private getModeInstruction(mode: DebateSettings['debateMode']): string {
    const map: Record<DebateSettings['debateMode'], string> = {
      'standard-debate': 'Focus mainly on why your position is strongest, while engaging with the best opposing point.',
      'direct-argument': 'Focus mainly on why another debater is wrong, incomplete, or using weak criteria.',
      'royal-rumble': 'React more directly and energetically, but still move the debate toward a better answer.'
    };

    return map[mode];
  }

  private buildDebaterRoster(experts: DebateParty[]): string {
    return experts.map(expert => `${expert.name} (${expert.displayName})`).join(', ');
  }

  private buildOpposingDebaterRoster(currentExpert: DebateParty, experts: DebateParty[]): string {
    return experts
      .filter(expert => expert.id !== currentExpert.id)
      .map(expert => `- ${expert.displayName}`)
      .join('\n');
  }

  private buildDebaterBrief(messages: DebateMessage[], currentPartyId: DebateParty['id']): string {
    return messages
      .filter(message => message.messageType === 'answer' && message.partyId !== currentPartyId)
      .map(message => `${this.getSpeakerLabel(message)}: ${this.truncate(message.content, 700)}`)
      .join('\n\n');
  }

  private buildConversationBrief(messages: DebateMessage[], excludePartyId?: DebateParty['id']): string {
    return messages
      .filter(message => message.partyId !== 'user' && message.partyId !== excludePartyId)
      .map(message => `${this.getSpeakerLabel(message)} [round ${message.round}, ${message.messageType}]: ${this.truncate(message.content, 800)}`)
      .join('\n\n') || 'No debate content yet.';
  }

  private getLatestNarratorInsight(messages: DebateMessage[]): string {
    const latest = [...messages]
      .reverse()
      .find(message => message.partyId === 'narrator');

    return latest ? this.truncate(latest.content, 900) : '';
  }

  private getSpeakerLabel(message: DebateMessage): string {
    const map: Record<string, string> = {
      narrator: 'Narrator',
      'expert-1': 'Maya',
      'expert-2': 'Jordan',
      'expert-3': 'Sam',
      'expert-4': 'Sunny',
      'expert-5': 'Wildcard'
    };

    return map[message.partyId] ?? message.partyId;
  }

  private hasConsensusSignal(messages: DebateMessage[]): boolean {
    const recentAnswers = messages
      .filter(message => message.messageType === 'answer')
      .slice(-3)
      .map(message => message.content.toLowerCase());

    if (recentAnswers.length < 3) {
      return false;
    }

    const consensusTerms = [
      'i agree',
      'we agree',
      'common ground',
      'consensus',
      'middle ground',
      'i can accept',
      'i\'ll concede',
      'fair point'
    ];

    return recentAnswers.every(answer => consensusTerms.some(term => answer.includes(term)));
  }

  private truncate(value: string, maxLength: number): string {
    if (value.length <= maxLength) {
      return value;
    }

    return `${value.slice(0, maxLength).trim()}...`;
  }

  private normaliseSettings(settings: DebateSettings): DebateSettings {
    return {
      debateMode: settings?.debateMode ?? 'standard-debate',
      debaterCount: Math.min(Math.max(settings?.debaterCount ?? 3, 1), 5),
      maxRounds: Math.min(Math.max(settings?.maxRounds ?? 3, 1), 3),
      endOnConsensus: settings?.endOnConsensus ?? true,
      debateStyle: settings?.debateStyle ?? 'dinner',
      narratorStyle: settings?.narratorStyle ?? 'sharp-judge',
      banterLevel: settings?.banterLevel ?? 'light',
      humourLevel: settings?.humourLevel ?? 'balanced',
      responseParagraphs: Math.min(Math.max(settings?.responseParagraphs ?? 2, 1), 5),
      expertPersonalities: settings?.expertPersonalities?.length
        ? settings.expertPersonalities
        : ['systems-thinker', 'contrarian', 'operator']
    };
  }
}
