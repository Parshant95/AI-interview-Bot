import { NextApiRequest, NextApiResponse } from 'next';
import axios from 'axios';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { input, jobProfile } = req.body;

  if (!input) {
    return res.status(400).json({ error: 'Input is required' });
  }

  // Create job-specific system prompt
  const systemPrompt = jobProfile ? 
    `You are an AI interviewer conducting a professional interview for a ${jobProfile.title} position. ${jobProfile.description} Ask relevant, probing questions that assess the candidate's suitability for this specific role. Keep responses conversational, professional, and focused on the job requirements. Ask follow-up questions based on their responses.` :
    'You are an AI interviewer conducting a professional interview. Ask relevant questions to assess the candidate\'s qualifications and fit.';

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
            content: input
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

    const aiReply = response.data.choices[0].message.content;
    res.status(200).json({ reply: aiReply });
  } catch (error: any) {
    console.error('Error calling LiteLLM:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Failed to get AI response',
      details: error.response?.data || error.message
    });
  }
}
