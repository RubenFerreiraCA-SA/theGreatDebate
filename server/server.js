import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import OpenAI from 'openai';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.post('/api/debate/ask-party', async (req, res) => {

  try {

    const {
      party,
      question,
      messages
    } = req.body;

    const completion =
      await openai.chat.completions.create({

        model: 'gpt-4.1-mini',

        messages: [

          {
            role: 'system',
            content: party.systemPrompt
          },

          ...messages.map(message => ({
            role:
              message.partyId === 'user'
                ? 'user'
                : 'assistant',

            content: message.content
          })),

          {
            role: 'user',
            content: question
          }

        ],

        temperature: party.temperature

      });

    res.json({

      partyId: party.id,

      response:
        completion.choices[0]
          .message
          .content,

      timestamp: new Date()

    });

  } catch (error) {

    console.error(error);

    res.status(500).json({
      error: 'Failed to process request'
    });

  }

});

const PORT =
  process.env.PORT || 3000;

app.listen(PORT, () => {

  console.log(
    `🚀 Server running on port ${PORT}`
  );

});