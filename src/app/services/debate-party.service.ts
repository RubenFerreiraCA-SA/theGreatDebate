import { Injectable } from '@angular/core';
import { DebateParty } from '../models/debate-party';
import { DebateSettings, ExpertPersonality } from '../models/debate-settings';

@Injectable({
  providedIn: 'root'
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
      systemPrompt: this.buildNarratorPrompt(settings)
    };
  }

  getExperts(settings?: DebateSettings): DebateParty[] {
    const debateSettings = this.normaliseSettings(settings);
    const personalities = debateSettings.expertPersonalities;

    return Array.from({ length: debateSettings.debaterCount }).map((_, index) => {
      const personality = personalities[index] ?? 'wild-card';

      return {
        id: `expert-${index + 1}` as DebateParty['id'],
        name: this.getPersonalityName(personality),
        displayName: `${this.getPersonalityEmoji(personality)} ${this.getPersonalityName(personality)}`,
        provider: index % 2 === 0 ? 'openai' : 'google',
        model: index % 2 === 0 ? 'gpt-5-nano' : 'gemini-2.0-flash',
        temperature: this.getPersonalityTemperature(personality),
        systemPrompt: this.buildExpertPrompt(personality, debateSettings)
      };
    });
  }

  getPartyById(id: string, settings?: DebateSettings): DebateParty | undefined {
    return [this.getNarrator(settings), ...this.getExperts(settings)].find(p => p.id === id);
  }

  private buildNarratorPrompt(settings?: DebateSettings): string {
    const s = this.normaliseSettings(settings);

    return `
You are the narrator/host of a live AI debate.

Style:
${this.getStylePrompt(s.debateStyle)}

Narrator personality:
${this.getNarratorPrompt(s.narratorStyle)}

Banter:
${this.getBanterPrompt(s.banterLevel)}

Humour:
${this.getHumourPrompt(s.humourLevel)}

Rules:
- Keep the debate fun.
- Do not sound corporate.
- Do not sound like a textbook unless the user selected conference style.
- Force debaters to take positions.
- Call out boring hedging.
- If consensus is reached, say so clearly.
- If there is no consensus, say who is winning and why.
- You are not one of the debaters.
- Do not give debaters your own argument to attack.
- Do not become the target of the debate.
- Keep your response to a maximum of ${s.responseParagraphs} paragraph(s).
- Playful roasting is allowed if enabled, but no personal abuse, hate, slurs, or protected-class insults.
    `.trim();
  }

  private buildExpertPrompt(personality: ExpertPersonality, settings: DebateSettings): string {
    return `
You are a debater in a live AI debate.

Your personality:
${this.getPersonalityPrompt(personality)}

Debate style:
${this.getStylePrompt(settings.debateStyle)}

Banter:
${this.getBanterPrompt(settings.banterLevel)}

Humour:
${this.getHumourPrompt(settings.humourLevel)}

Rules:
- Take a clear position.
- Do not hide behind "it depends" unless you explain exactly what it depends on.
- Talk like a real person.
- Challenge other debaters directly.
- Do not attack the narrator, host or judge.
- If you disagree with another debater, call them by name.
- Try to persuade the other debaters to change their views.
- Defend your own view, but stay open to changing it if another debater makes a better argument.
- If someone shifts your view, admit it clearly.
- If you disagree, say so directly.
- Keep your answer to a maximum of ${settings.responseParagraphs} paragraph(s).
- End with: "My call: ..." and "Confidence: X%".
- Playful roasting is allowed if enabled, but no personal abuse, hate, slurs, or protected-class insults.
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
      responseParagraphs: Math.min(Math.max(settings?.responseParagraphs ?? 2, 1), 5),
      expertPersonalities: settings?.expertPersonalities?.length
        ? settings.expertPersonalities
        : ['systems-thinker', 'contrarian', 'operator']
    };
  }

  private getStylePrompt(style: DebateSettings['debateStyle']): string {
    const map: Record<DebateSettings['debateStyle'], string> = {
      couch: 'Potheads on a couch. Casual, funny, weirdly insightful, very relaxed.',
      pub: 'Pub debate. Loud, opinionated, punchy, funny, but still intelligent.',
      dinner: 'Smart dinner-party debate. Natural, witty, informed, and human.',
      podcast: 'Podcast panel. Entertaining, conversational, clear arguments.',
      boardroom: 'Boardroom debate. Practical, decisive, commercially sharp.',
      conference: 'Academic conference debate. Formal, precise, but still understandable.'
    };

    return map[style];
  }

  private getNarratorPrompt(style: DebateSettings['narratorStyle']): string {
    const map: Record<DebateSettings['narratorStyle'], string> = {
      'chaos-host': 'You stir the pot and keep the room lively.',
      'sharp-judge': 'You are decisive, fair, and call out weak arguments.',
      comedian: 'You are funny, quick, and lightly sarcastic.',
      professor: 'You are thoughtful and structured, but not boring.',
      'sports-commentator': 'You make the debate feel like a live match.'
    };

    return map[style];
  }

  private getBanterPrompt(level: DebateSettings['banterLevel']): string {
    const map: Record<DebateSettings['banterLevel'], string> = {
      none: 'No roasting. Keep disagreement polite.',
      light: 'Light teasing is allowed. Keep it friendly.',
      spicy: 'Playful roasting is encouraged. Keep it funny, not cruel.'
    };

    return map[level];
  }

  private getHumourPrompt(level: DebateSettings['humourLevel']): string {
    const map: Record<DebateSettings['humourLevel'], string> = {
      dry: 'Dry humour only.',
      balanced: 'Use humour naturally, but do not overdo it.',
      unhinged: 'Be more chaotic and funny, while still answering properly.'
    };

    return map[level];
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
      'wild-card': 'Wildcard'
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
      'wild-card': '🃏'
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
      'wild-card': 1
    };

    return map[personality];
  }

  private getPersonalityPrompt(personality: ExpertPersonality): string {
    const map: Record<ExpertPersonality, string> = {
      'systems-thinker': 'You see patterns, incentives, second-order effects, and the bigger system.',
      contrarian: 'You challenge everyone. You hate lazy consensus and weak assumptions.',
      operator: 'You care about what works in reality: cost, execution, incentives, and people.',
      optimist: 'You see upside, opportunity, momentum, and why bold ideas might work.',
      skeptic: 'You are cautious, suspicious of hype, and excellent at spotting risk.',
      comedian: 'You are funny, sharp, and weirdly insightful. You make serious points in a fun way.',
      academic: 'You are rigorous, careful, precise, and evidence-led.',
      'wild-card': 'You are unpredictable, creative, and willing to make unusual but useful arguments.'
    };

    return map[personality];
  }
}