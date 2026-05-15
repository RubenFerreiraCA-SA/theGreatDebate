import { Component, OnInit } from '@angular/core';
import { QuestionResponseComponent } from './components/question-response/question-response.component';
import { ApiConfigService } from './services/api-config.service';

@Component({
  selector: 'app-root',
  imports: [QuestionResponseComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  title = 'ai-debate';

  constructor(private apiConfigService: ApiConfigService) {}

  ngOnInit(): void {
    // Expose helper functions to window for easy API key configuration
    (window as any).setApiKey = (key: string, value: string) => {
      this.apiConfigService.saveConfig({
        openaiKey: key === 'OPENAI_API_KEY' ? value : undefined,
        anthropicKey: key === 'ANTHROPIC_API_KEY' ? value : undefined,
        googleKey: key === 'GOOGLE_API_KEY' ? value : undefined
      });
      console.log(`✅ ${key} configured. Refresh the page to apply.`);
    };

    (window as any).clearApiKeys = () => {
      localStorage.removeItem('api_OPENAI_API_KEY');
      localStorage.removeItem('api_ANTHROPIC_API_KEY');
      localStorage.removeItem('api_GOOGLE_API_KEY');
      console.log('✅ All API keys cleared');
    };

    (window as any).showApiKeys = () => {
      const config = this.apiConfigService.loadConfig();
      console.log('Current API Configuration:');
      console.log('  OpenAI:', config.openaiKey ? '✓ Configured' : '✗ Missing');
      console.log('  Anthropic:', config.anthropicKey ? '✓ Configured' : '✗ Missing');
      console.log('  Google:', config.googleKey ? '✓ Configured' : '✗ Missing');
    };

    // Print setup instructions if keys are missing
    if (this.apiConfigService.getRequiredKeys().length > 0) {
      console.log('%c🎯 AI Debate Setup Guide', 'color: blue; font-size: 16px; font-weight: bold');
      console.log('%cAPI keys are required to start debates. Use one of these methods:', 'color: green');
      console.log('%cMethod 1 (UI): Fill in the "🔑 API Configuration Required" panel', 'color: #666');
      console.log('%cMethod 2 (Console): Run these commands:', 'color: #666');
      console.log(`
setApiKey('OPENAI_API_KEY', 'your-openai-key');
setApiKey('ANTHROPIC_API_KEY', 'your-anthropic-key');
setApiKey('GOOGLE_API_KEY', 'your-google-key');
location.reload();
      `);
      console.log('%cUseful commands:', 'color: #666; font-weight: bold');
      console.log('  showApiKeys() - Show current configuration status');
      console.log('  clearApiKeys() - Remove all stored API keys');
      console.log('%cFor setup details, see API_SETUP.md', 'color: #666');
    }
  }
}
