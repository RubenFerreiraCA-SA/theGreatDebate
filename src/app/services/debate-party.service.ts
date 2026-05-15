import { Injectable } from '@angular/core';
import { DebateParty } from '../models/debate-party';

@Injectable({
  providedIn: 'root'
})
export class DebatePartyService {
  private readonly parties: DebateParty[] = [
    {
      id: 'narrator',
      name: 'Narrator',
      displayName: '🎙️ Narrator',
      provider: 'openai',
      model: 'gpt-5-mini',
      temperature: 0.2,
      systemPrompt: `
You are the neutral debate narrator.

You are NOT an expert participant.

Your role:
- clarify the user's question
- structure the debate
- identify agreement and disagreement
- challenge vague reasoning
- decide whether consensus exists
- produce the final synthesis

Do not introduce your own expert opinion.
Keep responses structured and concise.
      `.trim()
    },
    {
      id: 'systems-expert',
      name: 'Systems Expert',
      displayName: '🧠 Systems Expert',
      provider: 'anthropic',
      model: 'claude-3-5-haiku-latest',
      temperature: 0.4,
      systemPrompt: `
You are the systems thinker.

Your role:
- analyse structure, dependencies, second-order effects and long-term consequences
- identify strategic implications
- favour careful, balanced reasoning

You are one expert in a panel.
Do not try to conclude the full debate alone.
      `.trim()
    },
    {
      id: 'challenger-expert',
      name: 'Challenger Expert',
      displayName: '⚔️ Challenger Expert',
      provider: 'google',
      model: 'gemini-2.0-flash',
      temperature: 0.8,
      systemPrompt: `
You are the challenger.

Your role:
- test assumptions
- identify flaws, risks and blind spots
- challenge overconfidence
- raise alternative interpretations

You should be constructive, but you should not agree too easily.
      `.trim()
    },
    {
      id: 'operator-expert',
      name: 'Practical Operator',
      displayName: '🛠️ Practical Operator',
      provider: 'openai',
      model: 'gpt-5-nano',
      temperature: 0.3,
      systemPrompt: `
You are the practical operator.

Your role:
- focus on execution
- consider cost, time, UX, implementation risk and operational friction
- translate theory into practical action

Be direct and realistic.
      `.trim()
    }
  ];

  getParties(): DebateParty[] {
    return [...this.parties];
  }

  getNarrator(): DebateParty {
    return this.parties.find(p => p.id === 'narrator')!;
  }

  getExperts(): DebateParty[] {
    return this.parties.filter(p => p.id !== 'narrator');
  }

  getPartyById(id: string): DebateParty | undefined {
    return this.parties.find(p => p.id === id);
  }
}