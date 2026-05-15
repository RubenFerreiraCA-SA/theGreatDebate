import { Component, OnInit } from '@angular/core';
import { QuestionResponseComponent } from './components/question-response/question-response.component';
import { ApiConfig, ApiConfigService } from './services/api-config.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [QuestionResponseComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  title = 'ai-debate';

  constructor(private readonly apiConfigService: ApiConfigService) {}

  ngOnInit(): void {
    (window as any).setApiKey = (key: string, value: string): void => {
      const currentConfig = this.apiConfigService.getConfig();

      const updatedConfig: ApiConfig = {
        ...currentConfig,
        openAiApiKey:
          key === 'OPENAI_API_KEY'
            ? value
            : currentConfig.openAiApiKey,
        anthropicApiKey:
          key === 'ANTHROPIC_API_KEY'
            ? value
            : currentConfig.anthropicApiKey,
        googleApiKey:
          key === 'GOOGLE_API_KEY'
            ? value
            : currentConfig.googleApiKey
      };

      this.apiConfigService.saveConfig(updatedConfig);

      console.log(`✅ ${key} configured.`);
    };

    (window as any).clearApiKeys = (): void => {
      this.apiConfigService.clearConfig();
      console.log('✅ All API keys cleared');
    };

    (window as any).showApiKeys = (): void => {
      const config = this.apiConfigService.getConfig();

      console.log('Current API Configuration:');
      console.log('  OpenAI:', config.openAiApiKey ? '✓ Configured' : '✗ Missing');
      console.log('  Anthropic:', config.anthropicApiKey ? '✓ Configured' : '✗ Missing');
      console.log('  Google:', config.googleApiKey ? '✓ Configured' : '✗ Missing');
    };

    if (!this.apiConfigService.hasAllRequiredKeys()) {
      console.log('%c🎯 AI Debate Setup Guide', 'color: blue; font-size: 16px; font-weight: bold');
      console.log('%cAPI keys are required to start debates.', 'color: green');
      console.log(`
setApiKey('OPENAI_API_KEY', 'your-openai-key');
setApiKey('ANTHROPIC_API_KEY', 'your-anthropic-key');
setApiKey('GOOGLE_API_KEY', 'your-google-key');

showApiKeys();
clearApiKeys();
      `);
    }
  }
}