# AI Debate - Setup Instructions

## Overview
This application uses real LLM APIs to conduct multi-round debates with three expert personas moderated by a narrator.

## API Providers & Models

The application uses three different LLM providers:

1. **OpenAI** - Narrator & Practical Operator Expert
   - Model: `gpt-4-turbo`
   - Get API key: https://platform.openai.com/account/api-keys

2. **Anthropic (Claude)** - Systems Expert
   - Model: `claude-3-haiku-20240307`
   - Get API key: https://console.anthropic.com/

3. **Google (Gemini)** - Challenger Expert
   - Model: `gemini-1.5-flash`
   - Get API key: https://aistudio.google.com/app/apikey

## Setup Steps

### Step 1: Obtain API Keys

1. Visit each provider's website above
2. Create an account or sign in
3. Generate API keys as per their instructions
4. Keep these keys secure and never share them

### Step 2: Configure API Keys in the App

**Option A: Using the UI Panel**
1. Open the application in your browser
2. You'll see the "🔑 API Configuration Required" panel
3. Enter each API key in the corresponding field:
   - OpenAI API Key (starts with `sk-`)
   - Anthropic API Key (starts with `sk-ant-`)
   - Google API Key
4. Click "Save API Keys"
5. Keys are stored securely in your browser's localStorage

**Option B: Using Browser Console**
1. Open browser DevTools (F12 or right-click → Inspect → Console)
2. Run these commands:
   ```javascript
   localStorage.setItem('api_OPENAI_API_KEY', 'your-openai-key-here');
   localStorage.setItem('api_ANTHROPIC_API_KEY', 'your-anthropic-key-here');
   localStorage.setItem('api_GOOGLE_API_KEY', 'your-google-key-here');
   location.reload(); // Refresh the page
   ```

## How It Works

Once API keys are configured:

1. **Enter a Question** - Type any question you'd like debated
2. **Narrator Clarifies** - The narrator explains what will be discussed
3. **Experts Respond** - Each expert provides their perspective:
   - 🏗️ Systems Expert (Claude) - Long-term, systematic thinking
   - ⚡ Challenger Expert (Gemini) - Tests assumptions, challenges reasoning
   - 🔧 Practical Operator (GPT-4) - Real-world constraints and feasibility
4. **Narrator Summarizes** - Identifies areas of consensus and disagreement
5. **Multi-Round Debate** - The debate continues for multiple rounds to find consensus (max 5 rounds)

## Features

- **Real AI Debate** - Uses actual LLM APIs, not mocked responses
- **Multiple Perspectives** - Three distinct expert voices with different reasoning styles
- **Neutral Moderation** - Narrator keeps discussion focused and productive
- **Consensus Tracking** - Identifies where experts agree and where they disagree
- **Custom Questions** - Ask about any topic you want debated
- **Secure Storage** - API keys stored locally, never sent to a backend server

## Security Notes

⚠️ **Important**: API keys are stored in your browser's localStorage. This means:
- They are only accessible from your browser on this domain
- They are NOT sent to any backend server
- If someone gains access to your browser, they could access your keys
- Consider using keys with spending limits or read-only permissions

## Troubleshooting

**"Missing API keys" error**
- Ensure all three API keys are entered in the configuration panel
- Verify keys are valid and have not expired
- Check for typos in key values

**"API error" responses**
- Verify your API keys are correct
- Check that you have sufficient API credits/quota with each provider
- Some models may not be available in your region - check provider documentation

**Slow responses**
- LLM API calls can take 10-30 seconds depending on provider load
- Be patient while waiting for debate responses
- Consider using the browser's network tab to debug API calls

## Cost Considerations

Using real LLMs will incur API charges:
- Each debate may cost $0.01 - $0.10 depending on response length
- Longer debates with more rounds will cost more
- Monitor your usage on each provider's dashboard

## Model Alternatives

You can modify [debate-party.service.ts](src/app/services/debate-party.service.ts) to use different models:

```typescript
// Example: Use GPT-4o instead of GPT-4 Turbo
model: 'gpt-4o'

// Example: Use Claude 3 Sonnet
model: 'claude-3-sonnet-20240229'

// Example: Use Gemini 2.0
model: 'gemini-2.0-flash'
```

Check each provider's documentation for available models.
