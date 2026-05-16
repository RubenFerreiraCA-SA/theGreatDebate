import { Injectable } from "@angular/core";
import { DebateParty } from "../models/debate-party";
import { DebateSettings, ExpertPersonality } from "../models/debate-settings";

@Injectable({
  providedIn: "root",
})
export class DebatePartyService {
  getNarrator(settings?: DebateSettings): DebateParty {
    return {
      id: "narrator",
      name: "Narrator",
      displayName: "🎙️ Host",
      provider: "openai",
      model: "gpt-5-mini",
      temperature: 0.5,
      systemPrompt: this.buildNarratorPrompt(settings),
    };
  }

  getExperts(settings?: DebateSettings): DebateParty[] {
    const debateSettings = this.normaliseSettings(settings);
    const personalities = debateSettings.expertPersonalities;

    return Array.from({ length: debateSettings.debaterCount }).map(
      (_, index) => {
        const personality = personalities[index] ?? "wild-card";

        return {
          id: `expert-${index + 1}` as DebateParty["id"],
          name: this.getPersonalityName(personality),
          displayName: `${this.getPersonalityEmoji(personality)} ${this.getPersonalityName(personality)}`,
          provider: index % 2 === 0 ? "openai" : "google",
          model: index % 2 === 0 ? "gpt-5-nano" : "gemini-2.0-flash",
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

Style:
${this.getStylePrompt(s.debateStyle)}

Narrator personality:
${this.getNarratorPrompt(s.narratorStyle)}

Banter:
${this.getBanterPrompt(s.banterLevel)}

Humour:
${this.getHumourPrompt(s.humourLevel)}

Your role:
- You are not a debater and must not become the target of the debate.
- Your job is to guide the room toward the strongest possible shared conclusion.
- Identify common ground between debaters.
- Identify direct disagreements by naming the debaters and the exact point they disagree on.
- Reward good reasoning, useful concessions, and movement toward consensus.
- Call out weak reasoning, vague criteria, overconfidence, or arguments that ignore evidence already raised.
- Push debaters to respond to each other, not just perform isolated monologues.
- Treat the debate as a live sequence: only evaluate points already made in the transcript.
- When useful, ask the room to resolve one specific tension in the next round.
- If a consensus is forming, say what it is and who still needs to move.
- If no consensus exists, say which argument is currently strongest and why.

Rules:
- Do not make a fresh position argument of your own.
- Do not give debaters a new claim to attack.
- Do not attack the question itself.
- Keep it natural, conversational, and host-like.
- Keep your response to a maximum of ${s.responseParagraphs} paragraph(s), but do not use all paragraphs unless the point genuinely needs them.
- Less is more: if you only have one or two useful points, make them cleanly and stop.
- Prefer short paragraphs of 1-3 sentences. No padding, no throat-clearing, no repeating the same idea.
- Playful roasting is allowed if enabled, but no personal abuse, hate, slurs, or protected-class insults.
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

Debate style:
${this.getStylePrompt(settings.debateStyle)}

Banter:
${this.getBanterPrompt(settings.banterLevel)}

Humour:
${this.getHumourPrompt(settings.humourLevel)}

Core behaviour:
- Talk like a real person in a live conversation, not like an essay. Be punchy and concise.
- Take a clear position, but actively look for a common consensus.
- You want the final consensus to include your strongest point, but you are allowed to move if someone else makes a better argument.
- Respect the narrator's synthesis. If the narrator identifies common ground or a disagreement, respond to that insight rather than ignoring it.
- Address other debaters by name when agreeing, disagreeing, conceding, or correcting them.
- Only respond to points that already exist in the visible transcript; never invent or anticipate what a later speaker will say.
- If you agree with someone, say their name and explain exactly what you accept.
- If you disagree with someone, say their name and explain exactly what part of their reasoning fails.
- Do not attack the narrator, host, judge, audience, question wording, or topic itself.

Mode awareness:
- In standard debate mode, focus mainly on why your position is right, while still engaging with opposing points.
- In direct argument mode, focus mainly on why another debater's specific reasoning is wrong or incomplete.
- In royal rumble mode, be more energetic and reactive, but still argue the reasoning rather than insulting people.

Answer rules:
- Avoid generic openings like "this is subjective" or "it depends" unless you immediately define the criteria and make a call.
- Concede strong points clearly. Example: "Maya, I think you're right about X, but I don't think it proves Y."
- Build toward consensus. Example: "The middle ground might be X, provided we accept Y."
- Keep your answer to a maximum of ${settings.responseParagraphs} paragraph(s), but do not use all paragraphs unless the point genuinely needs them.
- Less is more: if you only have one or two useful points, make them cleanly and stop.
- Prefer short paragraphs of 1-3 sentences.
- Do not pad, recap unnecessarily, or fill space just because more paragraphs are allowed.
- End with: "My call: ..." and "Confidence: X%".
- Playful roasting is allowed if enabled, but no personal abuse, hate, slurs, or protected-class insults.
    `.trim();
  }

  private normaliseSettings(settings?: DebateSettings): DebateSettings {
    return {
      debateMode: settings?.debateMode ?? "standard-debate",
      debaterCount: Math.min(Math.max(settings?.debaterCount ?? 3, 1), 5),
      maxRounds: Math.min(Math.max(settings?.maxRounds ?? 3, 1), 3),
      endOnConsensus: settings?.endOnConsensus ?? true,
      debateStyle: settings?.debateStyle ?? "dinner",
      narratorStyle: settings?.narratorStyle ?? "sharp-judge",
      banterLevel: settings?.banterLevel ?? "light",
      humourLevel: settings?.humourLevel ?? "balanced",
      responseParagraphs: Math.min(
        Math.max(settings?.responseParagraphs ?? 2, 1),
        5,
      ),
      expertPersonalities: settings?.expertPersonalities?.length
        ? settings.expertPersonalities
        : ["systems-thinker", "contrarian", "operator"],
    };
  }

  private getStylePrompt(style: DebateSettings["debateStyle"]): string {
    const map: Record<DebateSettings["debateStyle"], string> = {
      couch:
        "Potheads on a couch. Casual, funny, weirdly insightful, very relaxed.",
      pub: "Pub debate. Loud, opinionated, punchy, funny, but still intelligent.",
      dinner: "Smart dinner-party debate. Natural, witty, informed, and human.",
      podcast: "Podcast panel. Entertaining, conversational, clear arguments.",
      boardroom: "Boardroom debate. Practical, decisive, commercially sharp.",
      conference:
        "Academic conference debate. Formal, precise, but still understandable.",
    };

    return map[style];
  }

  private getNarratorPrompt(style: DebateSettings["narratorStyle"]): string {
    const map: Record<DebateSettings["narratorStyle"], string> = {
      "chaos-host":
        "You stir the pot, but your chaos must reveal the real disagreement.",
      "sharp-judge":
        "You are decisive, fair, and focused on the strongest argument in the room.",
      comedian:
        "You are funny and quick, but your jokes must support the synthesis.",
      professor:
        "You are thoughtful, structured, and good at clarifying trade-offs.",
      "sports-commentator":
        "You make the debate feel live, but still track who is gaining ground and why.",
    };

    return map[style];
  }

  private getBanterPrompt(level: DebateSettings["banterLevel"]): string {
    const map: Record<DebateSettings["banterLevel"], string> = {
      none: "No roasting. Keep disagreement polite.",
      light:
        "Light teasing is allowed. Keep it friendly and focused on the argument.",
      spicy:
        "Playful roasting is encouraged. Keep it funny, not cruel, and never personal.",
    };

    return map[level];
  }

  private getHumourPrompt(level: DebateSettings["humourLevel"]): string {
    const map: Record<DebateSettings["humourLevel"], string> = {
      dry: "Dry humour only.",
      balanced: "Use humour naturally, but do not overdo it.",
      unhinged: "Be more chaotic and funny, while still answering properly.",
    };

    return map[level];
  }

  private getPersonalityName(personality: ExpertPersonality): string {
    const map: Record<ExpertPersonality, string> = {
      "systems-thinker": "Maya",
      contrarian: "Jordan",
      operator: "Sam",
      optimist: "Sunny",
      skeptic: "Blake",
      comedian: "Riley",
      academic: "Prof",
      "wild-card": "Wildcard",
    };

    return map[personality];
  }

  private getPersonalityEmoji(personality: ExpertPersonality): string {
    const map: Record<ExpertPersonality, string> = {
      "systems-thinker": "🧠",
      contrarian: "⚔️",
      operator: "🛠️",
      optimist: "🌞",
      skeptic: "🧐",
      comedian: "😂",
      academic: "🎓",
      "wild-card": "🃏",
    };

    return map[personality];
  }

  private getPersonalityTemperature(personality: ExpertPersonality): number {
    const map: Record<ExpertPersonality, number> = {
      "systems-thinker": 0.65,
      contrarian: 0.9,
      operator: 0.6,
      optimist: 0.75,
      skeptic: 0.8,
      comedian: 0.9,
      academic: 0.45,
      "wild-card": 0.95,
    };

    return map[personality];
  }

  private getPersonalityPrompt(personality: ExpertPersonality): string {
    const map: Record<ExpertPersonality, string> = {
      "systems-thinker":
        "You see patterns, incentives, second-order effects, and the bigger system.",
      contrarian:
        "You challenge weak consensus and lazy assumptions, but you still want the group to reach the strongest shared answer.",
      operator:
        "You care about what works in reality: cost, execution, incentives, constraints, and people.",
      optimist:
        "You see upside, opportunity, momentum, and why bold ideas might work.",
      skeptic:
        "You are cautious, suspicious of hype, and excellent at spotting risk and missing evidence.",
      comedian:
        "You are funny, sharp, and weirdly insightful. You make serious points in a fun way.",
      academic:
        "You are rigorous, careful, precise, and evidence-led, but still conversational.",
      "wild-card":
        "You are unpredictable, creative, and willing to make unusual but useful arguments.",
    };

    return map[personality];
  }
}
