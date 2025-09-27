# AI Interviewer Project Instructions

This is a Next.js 14 AI Interviewer project that creates a Google Meet-style voice-to-voice interview experience.

## Project Structure
- `/app/interview/page.tsx` - Landing page with Start Interview button
- `/app/interview/InterviewUI.tsx` - Main interview interface with voice recognition
- `/pages/api/ask.ts` - API route for AI responses via LiteLLM
- `/pages/api/score.ts` - API route for interview scoring
- Uses TypeScript, TailwindCSS, and Web Speech API
- Only external dependency: axios

## Key Features
- 15-minute voice-to-voice interview
- Real-time transcript with AI and candidate messages
- Web Speech API for STT and TTS
- JSON scoring report at the end
- Google Meet-style UI with avatar, controls, and timer

## Environment Variables
- LITELLM_API_KEY - Your LiteLLM API key
- LITELLM_BASE_URL - Your LiteLLM base URL

## Development Notes
- Uses Azure GPT-4.1 model through LiteLLM proxy
- Implements structured scoring with evidence
- Voice recognition toggles with mic button
- Auto-scrolling transcript panel
