import { DebateMode } from "./debate-mode";

export type DebateStyle =
  | 'couch'
  | 'pub'
  | 'dinner'
  | 'podcast'
  | 'boardroom'
  | 'conference';

export type NarratorStyle =
  | 'chaos-host'
  | 'sharp-judge'
  | 'comedian'
  | 'professor'
  | 'sports-commentator';

export type BanterLevel =
  | 'none'
  | 'light'
  | 'spicy';

export type HumourLevel =
  | 'dry'
  | 'balanced'
  | 'unhinged';

export type ExpertPersonality =
  | 'systems-thinker'
  | 'contrarian'
  | 'operator'
  | 'optimist'
  | 'skeptic'
  | 'comedian'
  | 'academic'
  | 'wild-card';

export interface DebateSettings {
  debateMode: DebateMode;
  debaterCount: number;
  maxRounds: number;
  endOnConsensus: boolean;
  debateStyle: DebateStyle;
  narratorStyle: NarratorStyle;
  banterLevel: BanterLevel;
  humourLevel: HumourLevel;
  responseParagraphs: number;
  expertPersonalities: ExpertPersonality[];
}