# AI Interviewer

A Google Meet-style AI Interviewer built with Next.js 14, TypeScript, and TailwindCSS. This application conducts 15-minute voice-to-voice interviews and provides detailed scoring reports.

## Features

- **Voice-to-Voice Interview**: Real-time speech recognition and text-to-speech
- **Google Meet-style UI**: Professional interview interface with avatar, controls, and transcript
- **15-minute Timer**: Automatic interview duration management
- **Live Transcript**: Real-time conversation display with AI and candidate messages
- **AI-Powered Scoring**: Comprehensive evaluation on 4 key competencies
- **Professional Reports**: Detailed scoring breakdown with evidence

## Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: TailwindCSS
- **AI Integration**: LiteLLM proxy with Azure GPT-4.1
- **Voice**: Web Speech API (SpeechRecognition & SpeechSynthesis)
- **HTTP Client**: Axios

## Prerequisites

- Node.js 18+ installed
- Modern browser with Web Speech API support (Chrome recommended)
- LiteLLM proxy server configured
- Microphone access enabled

## Environment Setup

Create a `.env.local` file in the root directory:

```env
LITELLM_API_KEY=your_api_key_here
LITELLM_BASE_URL=https://your-litellm-url
```

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd ai-interviewer
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

## Project Structure

```
ai-interviewer/
├── app/
│   ├── globals.css           # Global styles with TailwindCSS
│   ├── layout.tsx           # Root layout component
│   ├── page.tsx             # Home page
│   └── interview/
│       ├── page.tsx         # Interview landing page
│       └── InterviewUI.tsx  # Main interview interface
├── pages/api/
│   ├── ask.ts              # AI response API endpoint
│   └── score.ts            # Interview scoring API endpoint
├── types/
│   └── speech.d.ts         # Web Speech API TypeScript declarations
├── .env.local              # Environment variables
├── package.json            # Dependencies and scripts
├── tailwind.config.js      # TailwindCSS configuration
└── tsconfig.json           # TypeScript configuration
```

## API Endpoints

### `/api/ask`
- **Method**: POST
- **Body**: `{ input: string }`
- **Purpose**: Get AI responses during the interview
- **Returns**: `{ reply: string }`

### `/api/score`
- **Method**: POST  
- **Body**: `{ answers: string[] }`
- **Purpose**: Generate interview scoring report
- **Returns**: Structured JSON with competency scores

## Interview Flow

1. **Landing Page**: Introduction and "Start Interview" button
2. **Interview Session**: 
   - 15-minute timer countdown
   - Voice recognition for candidate responses
   - AI-generated questions and feedback
   - Real-time transcript display
3. **Scoring Report**: 
   - Problem Solving (0-4 scale)
   - Communication (0-4 scale)
   - Technical Knowledge (0-4 scale)
   - Culture Fit (0-4 scale)
   - Total score and detailed evidence

## Controls

- **🎤 Microphone Button**: Toggle voice recognition on/off
- **⏹ End Interview**: Manually stop interview and trigger scoring
- **Timer**: Automatic interview termination at 15 minutes

## Browser Compatibility

- **Chrome**: Full support (recommended)
- **Edge**: Full support
- **Firefox**: Limited Web Speech API support
- **Safari**: Limited Web Speech API support

## Development Commands

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Troubleshooting

### Speech Recognition Issues
- Ensure microphone permissions are granted
- Use Chrome or Edge for best compatibility
- Check for background noise interference

### API Connection Issues
- Verify `.env.local` configuration
- Check LiteLLM proxy server status
- Review network connectivity

### Build Issues
- Run `npm install` to ensure all dependencies
- Clear `.next` folder and rebuild
- Check TypeScript compilation errors

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For issues and questions, please open a GitHub issue or contact the development team.
