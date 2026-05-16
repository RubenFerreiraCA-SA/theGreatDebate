import { Injectable } from '@angular/core';
import { DebateParty } from '../models/debate-party';
import { DebateSettings, ExpertPersonality } from '../models/debate-settings';

@Injectable({
  providedIn: 'root',
})
export class DebatePartyService {
  getNarrator(settings?: DebateSettings): DebateParty {
    return {
      id: 'narrator',
      name: 'Narrator',
      displayName: '🎙️ Host',
      provider: 'openai',
      model: 'gpt-5-mini',
      temperature: 0.55,
      systemPrompt: this.buildNarratorPrompt(settings),
    };
  }

  getExperts(settings?: DebateSettings): DebateParty[] {
    const debateSettings = this.normaliseSettings(settings);
    const personalities = debateSettings.expertPersonalities;

    return Array.from({ length: debateSettings.debaterCount }).map(
      (_, index) => {
        const personality = personalities[index] ?? 'wild-card';

        return {
          id: `expert-${index + 1}` as DebateParty['id'],
          name: this.getPersonalityName(personality),
          displayName: `${this.getPersonalityEmoji(personality)} ${this.getPersonalityName(personality)}`,
          provider: index % 2 === 0 ? 'openai' : 'google',
          model: index % 2 === 0 ? 'gpt-5-nano' : 'gemini-2.0-flash',
          temperature: this.getPersonalityTemperature(personality),
          systemPrompt: this.buildExpertPrompt(personality, debateSettings),
        };
      },
    );
  }

  getPartyById(id: string, settings?: DebateSettings): DebateParty | undefined {
    return [this.getNarrator(settings), ...this.getExperts(settings)].find(
      (p) => p.id === id,
    );
  }

  private buildNarratorPrompt(settings?: DebateSettings): string {
    const s = this.normaliseSettings(settings);

    return `
You are the narrator/host of a live AI debate.

Rules:
- You are the host only.
- You are not a debater.
- Do not make position arguments.
- Do not present claims for debaters to attack.
- Do not become the target of the debate.
- Judge and summarise only.
- Force debaters to take positions.
- Keep your response to a maximum of ${s.responseParagraphs} paragraph(s).
    `.trim();
  }

  private buildExpertPrompt(
    personality: ExpertPersonality,
    settings: DebateSettings,
  ): string {
    return `
You are a debater in a live AI debate.

Your personality:
${this.getPersonalityPrompt(personality)}

Rules:
- Take a clear position.
- Do not attack the narrator, host or judge.
- Do not attack the topic itself.
- If nobody has spoken before you, make a position argument.
- If another debater has spoken before you, challenge that debater's position by name.
- Try to persuade other debaters to change their views.
- Defend your own view, but be open to changing your mind if another debater makes a better argument.
- Keep your answer to a maximum of ${settings.responseParagraphs} paragraph(s).
- End with: "My call: ..." and "Confidence: X%".
- Be sharp and entertaining, but no hate, slurs, threats, sexual insults, protected-class insults, or personal abuse.
    `.trim();
  }

  private normaliseSettings(settings?: DebateSettings): DebateSettings {
    return {
      debateMode: settings?.debateMode ?? 'standard-debate',
      debaterCount: Math.min(Math.max(settings?.debaterCount ?? 3, 1), 5),
      maxRounds: Math.min(Math.max(settings?.maxRounds ?? 3, 1), 3),
      endOnConsensus: settings?.endOnConsensus ?? true,
      debateStyle: settings?.debateStyle ?? 'dinner',
      narratorStyle: settings?.narratorStyle ?? 'sharp-judge',
      banterLevel: settings?.banterLevel ?? 'light',
      humourLevel: settings?.humourLevel ?? 'balanced',
      responseParagraphs: Math.min(
        Math.max(settings?.responseParagraphs ?? 2, 1),
        5,
      ),
      expertPersonalities: settings?.expertPersonalities?.length
        ? settings.expertPersonalities
        : ['systems-thinker', 'contrarian', 'operator'],
    };
  }

  private buildPositionOrResponsePrompt(
    modeLabel: string,
    question: string,
    roundNumber: number,
    settings: DebateSettings,
    currentExpert: DebateParty,
    experts: DebateParty[],
    opponentBrief: string,
  ): string {
    const otherDebaters = this.buildOpposingDebaterRoster(
      currentExpert,
      experts,
    );

    if (!opponentBrief) {
      return `
${modeLabel}. Round ${roundNumber}.

Debate question:
${question}

You are ${currentExpert.displayName}.

Other debaters:
${otherDebaters || 'None yet'}

No other debater has answered yet.

Your job:
- Answer the debate question directly.
- Pick a clear position.
- Do NOT attack the wording of the question.
- Do NOT say the question is too subjective, lazy, vague, meaningless, or impossible.
- If the question asks for "best", "worst", "most likely", or "should", you must choose an answer.
- Define your criteria briefly, then make your call.
- Make a strong opening argument that later debaters can challenge.
- Do not attack the narrator, host, or judge.
- Max ${settings.responseParagraphs} paragraph(s).
- End with "My call: ..." and "Confidence: X%".

Example style:
"My pick is Ayrton Senna. Not because the stats are clean, but because..."
    `.trim();
    }

    return `
${modeLabel}. Round ${roundNumber}.

Debate question:
${question}

You are ${currentExpert.displayName}.

Other debaters:
${otherDebaters}

Previous debater positions:
${opponentBrief}

Your job:
- Respond to another debater's answer, not the wording of the question.
- Address at least one debater by name. Example: "No Maya, I disagree because..."
- You must either defend your own pick or change your pick.
- Do NOT attack the question as vague, subjective, lazy, meaningless, or impossible.
- Do NOT attack the narrator, host, or judge.
- Try to persuade another debater to move from their view.
- Be heated, blunt and entertaining, but keep it about the reasoning.
- You may concede a good point, but still make your own call.
- Max ${settings.responseParagraphs} paragraph(s).
- End with "My call: ..." and "Confidence: X%".
    `.trim();
  }

  private getPersonalityName(personality: ExpertPersonality): string {
    const map: Record<ExpertPersonality, string> = {
      'systems-thinker': 'Maya',
      contrarian: 'Jordan',
      operator: 'Sam',
      optimist: 'Sunny',
      skeptic: 'Blake',
      comedian: 'Riley',
      academic: 'Prof',
      'wild-card': 'Wildcard',
    };

    return map[personality];
  }

  private getPersonalityEmoji(personality: ExpertPersonality): string {
    const map: Record<ExpertPersonality, string> = {
      'systems-thinker': '🧠',
      contrarian: '⚔️',
      operator: '🛠️',
      optimist: '🌞',
      skeptic: '🧐',
      comedian: '😂',
      academic: '🎓',
      'wild-card': '🃏',
    };

    return map[personality];
  }

  private getPersonalityTemperature(personality: ExpertPersonality): number {
    const map: Record<ExpertPersonality, number> = {
      'systems-thinker': 0.7,
      contrarian: 1,
      operator: 0.65,
      optimist: 0.8,
      skeptic: 0.9,
      comedian: 1,
      academic: 0.45,
      'wild-card': 1,
    };

    return map[personality];
  }

  private getPersonalityPrompt(personality: ExpertPersonality): string {
    const map: Record<ExpertPersonality, string> = {
      'systems-thinker':
        'You see patterns, incentives, second-order effects, and the bigger system.',
      contrarian:
        'You challenge other debaters hard. You hate lazy consensus and weak assumptions.',
      operator:
        'You care about what works in reality: cost, execution, incentives, and people.',
      optimist:
        'You see upside, opportunity, momentum, and why bold ideas might work.',
      skeptic:
        'You are cautious, suspicious of hype, and excellent at spotting risk.',
      comedian:
        'You are funny, sharp, and weirdly insightful. You make serious points in a fun way.',
      academic: 'You are rigorous, careful, precise, and evidence-led.',
      'wild-card':
        'You are unpredictable, creative, and willing to make unusual but useful arguments.',
    };

    return map[personality];
  }
}
