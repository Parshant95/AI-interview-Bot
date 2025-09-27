import { NextApiRequest, NextApiResponse } from 'next';
import axios from 'axios';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { answers } = req.body;

  if (!answers || !Array.isArray(answers)) {
    return res.status(400).json({ error: 'Answers array is required' });
  }

  const systemPrompt = `You are an evaluator. Evaluate the following candidate answers on:
- Problem Solving
- Communication
- Technical Knowledge
- Culture Fit
Score each on a 0–4 scale and return strict JSON:
{
  "ProblemSolving": { "score": 3, "evidence": "..." },
  "Communication": { "score": 4, "evidence": "..." },
  "TechnicalKnowledge": { "score": 2, "evidence": "..." },
  "CultureFit": { "score": 3, "evidence": "..." },
  "TotalScore": 12
}`;

  const candidateAnswers = answers.join('\n\n');

  try {
    const response = await axios.post(
      `${process.env.LITELLM_BASE_URL}/chat/completions`,
      {
        model: 'azure/gpt-4.1',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: `Please evaluate these candidate answers:\n\n${candidateAnswers}`
          }
        ]
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.LITELLM_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const scoreText = response.data.choices[0].message.content;
    
    try {
      const scores = JSON.parse(scoreText);
      res.status(200).json(scores);
    } catch (parseError) {
      console.error('Error parsing scores JSON:', parseError);
      res.status(500).json({ error: 'Failed to parse scoring response' });
    }
  } catch (error: any) {
    console.error('Error calling LiteLLM for scoring:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Failed to get scoring response',
      details: error.response?.data || error.message
    });
  }
}
