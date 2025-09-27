'use client';

import { useState, useEffect, useRef } from 'react';
import axios from 'axios';

interface JobProfile {
  id: string;
  title: string;
  description: string;
  color: string;
}

interface Message {
  id: number;
  type: 'ai' | 'candidate';
  content: string;
  timestamp: Date;
}

interface ScoreData {
  ProblemSolving: { score: number; evidence: string };
  Communication: { score: number; evidence: string };
  TechnicalKnowledge: { score: number; evidence: string };
  CultureFit: { score: number; evidence: string };
  TotalScore: number;
}

interface InterviewUIProps {
  jobProfile: JobProfile;
  onExit: () => void;
}

export default function InterviewUI({ jobProfile, onExit }: InterviewUIProps) {
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [candidateAnswers, setCandidateAnswers] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(15 * 60);
  const [interviewEnded, setInterviewEnded] = useState(false);
  const [scores, setScores] = useState<ScoreData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const messageIdRef = useRef(0);
  const greetingSentRef = useRef(false);

  // Initialize camera
  useEffect(() => {
    const initCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: 1280, height: 720 },
          audio: false
        });
        setVideoStream(stream);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err: any) {
        console.error('Camera access error:', err);
        setCameraError('Camera access denied');
      }
    };

    initCamera();

    return () => {
      if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognition = new SpeechRecognition();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      
      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0])
          .map((result: any) => result.transcript)
          .join('');
          
        if (event.results[event.results.length - 1].isFinal) {
          handleCandidateResponse(transcript);
        }
      };
      
      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setError('Speech recognition error. Please try again.');
        setIsListening(false);
      };
      
      recognitionRef.current = recognition;
    } else {
      setError('Speech recognition not supported in this browser.');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Initialize greeting
  useEffect(() => {
    if (greetingSentRef.current) return;
    
    const greeting = `Hello! Welcome to your ${jobProfile.title} interview. I'm excited to learn more about you and assess your fit for this role. Could you please start by telling me about your background and experience relevant to ${jobProfile.title} positions?`;
    addMessage('ai', greeting);
    greetingSentRef.current = true;
    
    const timer = setTimeout(() => {
      speakText(greeting);
    }, 500);

    return () => clearTimeout(timer);
  }, [jobProfile.title]);

  // Timer countdown
  useEffect(() => {
    if (timeLeft > 0 && !interviewEnded) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0 && !interviewEnded) {
      endInterview();
    }
  }, [timeLeft, interviewEnded]);

  // Auto-scroll transcript
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [messages]);

  const addMessage = (type: 'ai' | 'candidate', content: string) => {
    const message: Message = {
      id: messageIdRef.current++,
      type,
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, message]);
  };

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.volume = 0.8;
      speechSynthesis.speak(utterance);
    }
  };

  const handleCandidateResponse = async (transcript: string) => {
    if (!transcript.trim()) return;
    
    addMessage('candidate', transcript);
    setCandidateAnswers(prev => [...prev, transcript]);
    setIsListening(false);
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await axios.post('/api/ask', { 
        input: transcript, 
        jobProfile: jobProfile 
      });
      const aiReply = response.data.reply;
      
      addMessage('ai', aiReply);
      speakText(aiReply);
    } catch (err: any) {
      const errorMessage = 'Sorry, I had trouble processing that. Could you please try again?';
      setError('Failed to get AI response. Please try again.');
      addMessage('ai', errorMessage);
      speakText(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      setError('Speech recognition not supported in this browser.');
      return;
    }
    
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setError(null);
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const endInterview = async () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
    setInterviewEnded(true);
    setIsLoading(true);
    
    try {
      const response = await axios.post('/api/score', { answers: candidateAnswers });
      setScores(response.data);
    } catch (err: any) {
      setError('Failed to generate scoring report. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const retryLastMessage = () => {
    if (candidateAnswers.length > 0) {
      const lastAnswer = candidateAnswers[candidateAnswers.length - 1];
      handleCandidateResponse(lastAnswer);
    }
  };

  if (interviewEnded && scores) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h1 className="text-3xl font-bold text-center text-gray-900 mb-8">
              Interview Complete! 
            </h1>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              {Object.entries(scores).map(([key, value]) => {
                if (key === 'TotalScore') return null;
                
                const competencyName = key.replace(/([A-Z])/g, ' $1').trim();
                const scoreData = value as { score: number; evidence: string };
                
                return (
                  <div key={key} className="bg-gray-50 rounded-lg p-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {competencyName}
                    </h3>
                    <div className="flex items-center mb-3">
                      <span className="text-2xl font-bold text-blue-600 mr-2">
                        {scoreData.score}/4
                      </span>
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ width: `${(scoreData.score / 4) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600">{scoreData.evidence}</p>
                  </div>
                );
              })}
            </div>
            
            <div className="text-center bg-blue-50 rounded-lg p-6 mb-6">
              <h2 className="text-2xl font-bold text-blue-900 mb-2">
                Total Score: {scores.TotalScore}/16
              </h2>
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div 
                  className="bg-blue-600 h-4 rounded-full" 
                  style={{ width: `${(scores.TotalScore / 16) * 100}%` }}
                ></div>
              </div>
            </div>
            
            <div className="text-center">
              <button
                onClick={onExit}
                className="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200"
              >
                Return to Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex">
      {/* Main Interview Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-gray-800 p-4 flex justify-between items-center">
          <div className="text-white">
            <h1 className="text-xl font-semibold">{jobProfile.title} Interview</h1>
            <p className="text-sm text-gray-300">Live Interview Session</p>
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="text-white text-lg font-mono">
              {formatTime(timeLeft)}
            </div>
            <button
              onClick={onExit}
              className="text-gray-300 hover:text-white transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Video Area */}
        <div className="flex-1 flex items-center justify-center bg-gray-800 relative">
          <div className="flex items-center space-x-8">
            {/* AI Avatar */}
            <div className="text-center">
              <div className="w-48 h-36 bg-gradient-to-br from-purple-500 to-blue-600 rounded-lg flex flex-col items-center justify-center text-white shadow-lg border-4 border-white mb-4 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-purple-600/20 animate-pulse"></div>
                <svg className="w-16 h-16 mb-2 relative z-10" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                <p className="text-sm font-semibold relative z-10">AI Interviewer</p>
                {isLoading && (
                  <div className="absolute bottom-2 left-2 w-2 h-2 bg-green-400 rounded-full animate-ping"></div>
                )}
              </div>
              <p className="text-white text-sm">AI Interviewer</p>
            </div>

            {/* VS indicator */}
            <div className="text-white text-2xl font-bold bg-gray-700 rounded-full w-12 h-12 flex items-center justify-center">
              VS
            </div>

            {/* Candidate Video Feed */}
            <div className="text-center">
              <div className="relative mb-4">
                {videoStream && !cameraError ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-48 h-36 object-cover rounded-lg shadow-lg border-4 border-white"
                  />
                ) : (
                  <div className="w-48 h-36 bg-gradient-to-br from-blue-400 to-blue-600 rounded-lg flex flex-col items-center justify-center text-white shadow-lg border-4 border-white">
                    <svg className="w-12 h-12 mb-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                    </svg>
                    <p className="text-xs">{cameraError || 'Camera Loading...'}</p>
                  </div>
                )}
                
                {/* Job Profile Badge */}
                <div className={`absolute -top-3 -right-3 ${jobProfile.color} text-white px-2 py-1 rounded-full text-xs font-semibold`}>
                  {jobProfile.title}
                </div>
              </div>
              <p className="text-white text-sm">You</p>
            </div>
          </div>
          
          {/* Controls */}
          <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2">
            <div className="flex justify-center space-x-4">
              <button
                onClick={toggleListening}
                disabled={interviewEnded || isLoading}
                className={`p-4 rounded-full transition-all duration-200 ${
                  isListening 
                    ? 'bg-red-600 hover:bg-red-700 animate-pulse' 
                    : 'bg-blue-600 hover:bg-blue-700'
                } text-white disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" />
                </svg>
              </button>
              
              <button
                onClick={endInterview}
                disabled={interviewEnded}
                className="p-4 rounded-full bg-red-600 hover:bg-red-700 text-white transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 012 0v4a1 1 0 11-2 0V7zM12 7a1 1 0 10-2 0v4a1 1 0 102 0V7z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            
            <div className="mt-4 text-white text-center">
              <p className="text-sm">
                {isListening ? '🎤 Listening...' : isLoading ? '⏳ Processing...' : '🎤 Click to speak'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Transcript Panel */}
      <div className="w-96 bg-white flex flex-col">
        <div className="p-4 border-b bg-gray-50">
          <h2 className="font-semibold text-gray-900">Transcript</h2>
        </div>
        
        <div 
          ref={transcriptRef}
          className="flex-1 overflow-y-auto p-4 space-y-4"
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'ai' ? 'justify-start' : 'justify-end'}`}
            >
              <div
                className={`max-w-xs px-3 py-2 rounded-lg ${
                  message.type === 'ai'
                    ? 'bg-blue-100 text-blue-900'
                    : 'bg-gray-100 text-gray-900'
                }`}
              >
                <p className="text-sm">{message.content}</p>
                <p className="text-xs opacity-50 mt-1">
                  {message.timestamp.toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-blue-100 text-blue-900 px-3 py-2 rounded-lg">
                <p className="text-sm">AI is thinking...</p>
              </div>
            </div>
          )}
        </div>
        
        {error && (
          <div className="p-4 bg-red-50 border-t border-red-200">
            <p className="text-sm text-red-700">{error}</p>
            <button
              onClick={retryLastMessage}
              className="mt-2 text-xs text-red-600 hover:text-red-800 underline"
            >
              Retry last message
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
