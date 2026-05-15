import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface ApiConfig {
  openaiKey: string;
  anthropicKey: string;
  googleKey: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiConfigService {
  private configSubject = new BehaviorSubject<ApiConfig>(this.loadConfig());
  public config$ = this.configSubject.asObservable();

  constructor() {}

  loadConfig(): ApiConfig {
    return {
      openaiKey: localStorage.getItem('api_OPENAI_API_KEY') || '',
      anthropicKey: localStorage.getItem('api_ANTHROPIC_API_KEY') || '',
      googleKey: localStorage.getItem('api_GOOGLE_API_KEY') || ''
    };
  }

  saveConfig(config: Partial<ApiConfig>): void {
    const current = this.loadConfig();
    const updated = { ...current, ...config };

    if (config.openaiKey !== undefined) {
      if (config.openaiKey) {
        localStorage.setItem('api_OPENAI_API_KEY', config.openaiKey);
      } else {
        localStorage.removeItem('api_OPENAI_API_KEY');
      }
    }

    if (config.anthropicKey !== undefined) {
      if (config.anthropicKey) {
        localStorage.setItem('api_ANTHROPIC_API_KEY', config.anthropicKey);
      } else {
        localStorage.removeItem('api_ANTHROPIC_API_KEY');
      }
    }

    if (config.googleKey !== undefined) {
      if (config.googleKey) {
        localStorage.setItem('api_GOOGLE_API_KEY', config.googleKey);
      } else {
        localStorage.removeItem('api_GOOGLE_API_KEY');
      }
    }

    this.configSubject.next(updated);
  }

  hasAllKeys(): boolean {
    const config = this.loadConfig();
    return !!(config.openaiKey && config.anthropicKey && config.googleKey);
  }

  getRequiredKeys(): string[] {
    const config = this.loadConfig();
    const missing: string[] = [];

    if (!config.openaiKey) missing.push('OPENAI_API_KEY');
    if (!config.anthropicKey) missing.push('ANTHROPIC_API_KEY');
    if (!config.googleKey) missing.push('GOOGLE_API_KEY');

    return missing;
  }
}
