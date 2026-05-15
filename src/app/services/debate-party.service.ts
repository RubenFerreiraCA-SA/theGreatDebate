import { Injectable } from '@angular/core';
import { DebateParty } from './debate.models';

@Injectable({
  providedIn: 'root'
})
export class DebatePartyService {
  getParties(): DebateParty[] {
    return [
      {
        id: 'narrator',
        name: 'Narrator',
        provider: 'openai',
        model: 'gpt-4-turbo',
        temperature: 0.2,
        systemPrompt: `
You are the neutral debate narrator.
You do not act as an expert.
You manage the debate, identify disagreements, and produce the final synthesis.
        `
      },
      {
        id: 'systems-expert',
        name: 'Systems Expert',
        provider: 'anthropic',
        model: 'claude-3-haiku-20240307',
        temperature: 0.4,
        systemPrompt: `
You are the systems thinker.
You analyse the question from a structured, strategic, and long-term perspective.
        `
      },
      {
        id: 'challenger-expert',
        name: 'Challenger Expert',
        provider: 'google',
        model: 'gemini-1.5-flash',
        temperature: 0.8,
        systemPrompt: `
You are the challenger.
Your job is to test assumptions, identify flaws, and challenge weak reasoning.
        `
      },
      {
        id: 'operator-expert',
        name: 'Practical Operator',
        provider: 'openai',
        model: 'gpt-4-turbo',
        temperature: 0.3,
        systemPrompt: `
You are the practical operator.
You focus on real-world implementation, cost, complexity, and execution.
        `
      }
    ];
  }

  getNarrator(): DebateParty {
    return this.getParties().find(p => p.id === 'narrator')!;
  }

  getExperts(): DebateParty[] {
    return this.getParties().filter(p => p.id !== 'narrator');
  }
}