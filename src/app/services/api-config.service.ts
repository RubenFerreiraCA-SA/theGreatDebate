import { Injectable } from '@angular/core';

export interface ApiConfig {
  debateApiBaseUrl: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiConfigService {
  private readonly defaultConfig: ApiConfig = {
    debateApiBaseUrl: '/api/debate'
  };

  getConfig(): ApiConfig {
    return this.defaultConfig;
  }

  getDebateApiBaseUrl(): string {
    return this.defaultConfig.debateApiBaseUrl;
  }

  getRequiredKeys(): Array<keyof ApiConfig> {
    return [];
  }

  hasAllRequiredKeys(): boolean {
    return true;
  }

  saveConfig(_: ApiConfig): void {
    // No-op. Frontend should not save AI provider keys.
  }

  clearConfig(): void {
    // No-op.
  }
}