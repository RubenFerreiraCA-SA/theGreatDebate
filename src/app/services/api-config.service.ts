import { Injectable } from '@angular/core';

export interface ApiConfig {
  debateApiBaseUrl: string;
  openAiApiKey?: string;
  anthropicApiKey?: string;
  googleApiKey?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiConfigService {
  private readonly storageKey = 'ai_debate_config';

  getConfig(): ApiConfig {
    const rawConfig = localStorage.getItem(this.storageKey);

    if (!rawConfig) {
      return {
        debateApiBaseUrl: '/api/debate'
      };
    }

    return JSON.parse(rawConfig) as ApiConfig;
  }

  saveConfig(config: ApiConfig): void {
    localStorage.setItem(
      this.storageKey,
      JSON.stringify(config)
    );
  }

  getDebateApiBaseUrl(): string {
    return this.getConfig().debateApiBaseUrl;
  }

  getRequiredKeys(): Array<keyof ApiConfig> {
    return [
      'openAiApiKey',
      'anthropicApiKey',
      'googleApiKey'
    ];
  }

  hasAllRequiredKeys(): boolean {
    const config = this.getConfig();

    return this.getRequiredKeys().every(
      key => !!config[key]
    );
  }

  clearConfig(): void {
    localStorage.removeItem(this.storageKey);
  }
}