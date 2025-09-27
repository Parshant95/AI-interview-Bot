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
    console.log('=== GREETING INIT START ===');
    console.log('Adding initial greeting message:', greeting.substring(0, 50) + '...');
    addMessage('ai', greeting);
    greetingSentRef.current = true;
    
    // Ensure speech synthesis happens with voice loading
    const speakWelcome = () => {
      if ('speechSynthesis' in window) {
        speechSynthesis.cancel();
        console.log('=== ABOUT TO SPEAK WELCOME ===');
        console.log('Full greeting text:', greeting);
        speakText(greeting);
      }
    };
    
    // Wait for voices to load if they're not already loaded
    if (speechSynthesis.getVoices().length === 0) {
      speechSynthesis.addEventListener('voiceschanged', speakWelcome, { once: true });
      setTimeout(speakWelcome, 2000); // Fallback timeout
    } else {
      setTimeout(speakWelcome, 1500);
    }
  }, [jobProfile.title]); // Removed messages.length dependency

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
      console.log('Speaking text:', text.substring(0, 50) + '...');
      // Cancel any ongoing speech to prevent queue buildup
      speechSynthesis.cancel();
      
      // Wait a bit for cancel to complete before speaking new text
      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(text);
        
        // Get available voices and select a good female voice
        const voices = speechSynthesis.getVoices();
        const preferredVoices = [
          'Microsoft Zira - English (United States)',
          'Microsoft Aria - English (United States)', 
          'Google US English Female',
          'Alex',
          'Samantha'
        ];
        
        let selectedVoice: SpeechSynthesisVoice | undefined = undefined;
        for (const preferred of preferredVoices) {
          selectedVoice = voices.find(voice => voice.name.includes(preferred) || voice.name === preferred);
          if (selectedVoice) break;
        }
        
        // Fallback to any female voice
        if (!selectedVoice) {
          selectedVoice = voices.find(voice => 
            voice.name.toLowerCase().includes('female') || 
            voice.name.toLowerCase().includes('zira') ||
            voice.name.toLowerCase().includes('aria')
          );
        }
        
        if (selectedVoice) {
          utterance.voice = selectedVoice;
          console.log('Using voice:', selectedVoice.name);
        }
        
        // Enhanced speech parameters for better quality
        utterance.rate = 0.85; // Slightly slower for clarity
        utterance.pitch = 1.1; // Slightly higher pitch for friendliness
        utterance.volume = 0.9; // Higher volume
        utterance.onstart = () => console.log('Speech started for:', text.substring(0, 50) + '...');
        utterance.onend = () => console.log('Speech ended for:', text.substring(0, 50) + '...');
        utterance.onerror = (event) => console.error('Speech error:', event);
        
        speechSynthesis.speak(utterance);
      }, 150);
    } else {
      console.log('Speech synthesis not supported');
    }
  };

  const handleCandidateResponse = async (transcript: string) => {
    if (!transcript.trim()) return;
    
    // Immediately stop recognition and update state
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        console.log('Recognition already stopped');
      }
    }
    setIsListening(false);
    
    addMessage('candidate', transcript);
    setCandidateAnswers(prev => [...prev, transcript]);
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
      try {
        recognitionRef.current.stop();
        setIsListening(false);
      } catch (err) {
        console.error('Error stopping speech recognition:', err);
        setIsListening(false);
      }
    } else {
      try {
        setError(null);
        // Ensure previous recognition is stopped before starting new one
        recognitionRef.current.stop();
        setTimeout(() => {
          try {
            recognitionRef.current.start();
            setIsListening(true);
          } catch (startErr) {
            console.error('Error starting speech recognition:', startErr);
            setError('Could not start speech recognition. Please try again.');
          }
        }, 100);
      } catch (err: any) {
        console.error('Error with speech recognition:', err);
        setError('Could not start speech recognition. Please check your microphone permissions.');
        setIsListening(false);
      }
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
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white/10 backdrop-blur-sm rounded-3xl shadow-2xl p-8 md:p-12 border border-white/20">
            {/* Header */}
            <div className="text-center mb-12">
              <div className="w-20 h-20 bg-gradient-to-r from-green-500 to-blue-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
                <span className="bg-gradient-to-r from-green-400 to-blue-400 bg-clip-text text-transparent">
                  Interview Complete!
                </span>
              </h1>
              <p className="text-xl text-gray-300">Here's your detailed performance analysis</p>
            </div>
            
            {/* Competency Scores */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              {Object.entries(scores).map(([key, value]) => {
                if (key === 'TotalScore') return null;
                
                const competencyName = key.replace(/([A-Z])/g, ' $1').trim();
                const scoreData = value as { score: number; evidence: string };
                const percentage = (scoreData.score / 4) * 100;
                
                return (
                  <div key={key} className="group bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10 hover:bg-white/10 transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-bold text-white">
                        {competencyName}
                      </h3>
                      <div className="text-3xl font-bold text-blue-400">
                        {scoreData.score}/4
                      </div>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="mb-4">
                      <div className="w-full bg-gray-700/50 rounded-full h-3 overflow-hidden">
                        <div 
                          className="bg-gradient-to-r from-blue-500 to-purple-500 h-3 rounded-full transition-all duration-1000 ease-out" 
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                      <div className="text-right text-sm text-gray-400 mt-1">
                        {percentage.toFixed(0)}%
                      </div>
                    </div>
                    
                    <p className="text-gray-300 text-sm leading-relaxed">{scoreData.evidence}</p>
                  </div>
                );
              })}
            </div>
            
            {/* Total Score */}
            <div className="text-center bg-gradient-to-r from-blue-500/20 to-purple-500/20 backdrop-blur-sm rounded-2xl p-8 mb-8 border border-white/20">
              <h2 className="text-3xl font-bold text-white mb-4">
                Total Score
              </h2>
              <div className="text-6xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-4">
                {scores.TotalScore}/16
              </div>
              <div className="w-full bg-gray-700/50 rounded-full h-6 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-blue-500 to-purple-500 h-6 rounded-full transition-all duration-1000 ease-out" 
                  style={{ width: `${(scores.TotalScore / 16) * 100}%` }}
                ></div>
              </div>
              <p className="text-gray-300 mt-4">
                {scores.TotalScore >= 12 ? 'Excellent performance!' : 
                 scores.TotalScore >= 8 ? 'Good performance!' : 
                 'Keep practicing to improve your skills!'}
              </p>
            </div>
            
            {/* Action Button */}
            <div className="text-center">
              <button
                onClick={onExit}
                className="group relative inline-flex items-center justify-center px-8 py-4 text-lg font-semibold text-white bg-gradient-to-r from-gray-600 to-gray-700 rounded-full hover:from-gray-700 hover:to-gray-800 transform hover:scale-105 transition-all duration-300 shadow-2xl"
              >
                <span className="relative z-10">Return to Home</span>
                <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex flex-col lg:flex-row">
      {/* Main Interview Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white/10 backdrop-blur-sm border-b border-white/20 p-6 flex justify-between items-center">
          <div className="text-white">
            <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              {jobProfile.title} Interview
            </h1>
            <p className="text-gray-300 mt-1">Live Interview Session</p>
          </div>
          
          <div className="flex items-center space-x-6">
            {/* Timer */}
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-6 py-3 border border-white/20">
              <div className="text-white text-2xl font-mono font-bold">
                {formatTime(timeLeft)}
              </div>
              <div className="text-gray-400 text-sm text-center">Time Remaining</div>
            </div>
            
            {/* Exit Button */}
            <button
              onClick={onExit}
              className="group p-3 bg-red-500/20 hover:bg-red-500/30 rounded-2xl border border-red-400/30 hover:border-red-400/50 transition-all duration-300"
            >
              <svg className="w-6 h-6 text-red-400 group-hover:text-red-300 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Video Area */}
        <div className="flex-1 flex items-center justify-center relative p-8">
          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-30">
            <div className="absolute inset-0" style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.05'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
            }}></div>
          </div>
          
          <div className="flex flex-col lg:flex-row items-center justify-center space-y-8 lg:space-y-0 lg:space-x-16 w-full max-w-6xl relative z-10">
            {/* AI Avatar */}
            <div className="text-center flex-1 group">
              <div className="relative mb-6">
                <div className="w-64 h-40 sm:w-72 sm:h-48 bg-gradient-to-br from-purple-500 via-blue-600 to-indigo-700 rounded-3xl flex flex-col items-center justify-center text-white shadow-2xl border-4 border-white/20 backdrop-blur-sm relative overflow-hidden group-hover:scale-105 transition-transform duration-300">
                  {/* Animated Background */}
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-purple-600/20 animate-pulse"></div>
                  
                  {/* AI Icon */}
                  <div className="relative z-10 text-center">
                    <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mb-4 backdrop-blur-sm">
                      <svg className="w-12 h-12 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                      </svg>
                    </div>
                    <p className="text-lg font-bold">AI Interviewer</p>
                    <p className="text-sm text-white/80">Powered by AI</p>
                  </div>
                  
                  {/* Loading Indicator */}
                  {isLoading && (
                    <div className="absolute bottom-4 left-4 flex space-x-2">
                      <div className="w-3 h-3 bg-green-400 rounded-full animate-bounce"></div>
                      <div className="w-3 h-3 bg-green-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                      <div className="w-3 h-3 bg-green-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                    </div>
                  )}
                  
                  {/* Speaking Indicator */}
                  {isListening && (
                    <div className="absolute top-4 right-4 w-4 h-4 bg-red-500 rounded-full animate-pulse"></div>
                  )}
                </div>
                
                {/* Status Badge */}
                <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 bg-white/20 backdrop-blur-sm rounded-full px-4 py-2 border border-white/30">
                  <span className="text-white text-sm font-medium">AI Interviewer</span>
                </div>
              </div>
            </div>

            {/* VS Indicator */}
            <div className="flex-shrink-0">
              <div className="relative">
                <div className="w-20 h-20 bg-gradient-to-r from-gray-700 to-gray-800 rounded-full flex items-center justify-center shadow-2xl border-4 border-white/20 backdrop-blur-sm">
                  <span className="text-white text-2xl font-bold">VS</span>
                </div>
                <div className="absolute inset-0 bg-gradient-to-r from-gray-700 to-gray-800 rounded-full animate-ping opacity-20"></div>
              </div>
            </div>

            {/* Candidate Video Feed */}
            <div className="text-center flex-1 group">
              <div className="relative mb-6">
                {videoStream && !cameraError ? (
                  <div className="relative">
                    <video
                      ref={videoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-64 h-40 sm:w-72 sm:h-48 object-cover rounded-3xl shadow-2xl border-4 border-white/20 backdrop-blur-sm group-hover:scale-105 transition-transform duration-300"
                    />
                    {/* Video Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent rounded-3xl"></div>
                  </div>
                ) : (
                  <div className="w-64 h-40 sm:w-72 sm:h-48 bg-gradient-to-br from-blue-400 via-blue-600 to-indigo-700 rounded-3xl flex flex-col items-center justify-center text-white shadow-2xl border-4 border-white/20 backdrop-blur-sm group-hover:scale-105 transition-transform duration-300">
                    <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mb-4 backdrop-blur-sm">
                      <svg className="w-12 h-12 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <p className="text-sm font-medium">{cameraError || 'Camera Loading...'}</p>
                  </div>
                )}
                
                {/* Job Profile Badge */}
                <div className={`absolute -top-3 -right-3 ${jobProfile.color} text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg border-2 border-white/20 backdrop-blur-sm`}>
                  {jobProfile.title}
                </div>
                
                {/* Speaking Indicator */}
                {isListening && (
                  <div className="absolute top-4 left-4 w-4 h-4 bg-red-500 rounded-full animate-pulse"></div>
                )}
              </div>
              
              {/* Status Badge */}
              <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 bg-white/20 backdrop-blur-sm rounded-full px-4 py-2 border border-white/30">
                <span className="text-white text-sm font-medium">You ({jobProfile.title})</span>
              </div>
            </div>
          </div>
          
          {/* Controls */}
          <div className="absolute bottom-4 lg:bottom-12 left-1/2 transform -translate-x-1/2 w-full max-w-md px-4">
            <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-4 lg:p-6 border border-white/20 shadow-2xl">
              <div className="flex justify-center space-x-4 lg:space-x-6">
                {/* Microphone Button */}
                <button
                  onClick={toggleListening}
                  disabled={interviewEnded || isLoading}
                  className={`group relative p-4 lg:p-6 rounded-2xl transition-all duration-300 transform hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${
                    isListening 
                      ? 'bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/25 animate-pulse' 
                      : 'bg-blue-500 hover:bg-blue-600 shadow-lg shadow-blue-500/25'
                  }`}
                >
                  <svg className="w-6 h-6 lg:w-8 lg:h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" />
                  </svg>
                  
                  {/* Ripple Effect */}
                  {isListening && (
                    <div className="absolute inset-0 rounded-2xl bg-red-400 animate-ping opacity-30"></div>
                  )}
                </button>
                
                {/* End Interview Button */}
                <button
                  onClick={endInterview}
                  disabled={interviewEnded}
                  className="group relative p-4 lg:p-6 rounded-2xl bg-red-500 hover:bg-red-600 text-white transition-all duration-300 transform hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 shadow-lg shadow-red-500/25"
                >
                  <svg className="w-6 h-6 lg:w-8 lg:h-8" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 012 0v4a1 1 0 11-2 0V7zM12 7a1 1 0 10-2 0v4a1 1 0 102 0V7z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
              
              {/* Status Text */}
              <div className="mt-6 text-center">
                <div className="inline-flex items-center px-4 py-2 bg-white/10 rounded-full border border-white/20">
                  <div className={`w-3 h-3 rounded-full mr-3 ${
                    isListening ? 'bg-red-500 animate-pulse' : 
                    isLoading ? 'bg-yellow-500 animate-pulse' : 
                    'bg-green-500'
                  }`}></div>
                  <span className="text-white text-sm font-medium">
                    {isListening ? '🎤 Listening...' : isLoading ? '⏳ Processing...' : '🎤 Click to speak'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Transcript Panel */}
      <div className="w-full lg:w-96 bg-white/10 backdrop-blur-sm flex flex-col h-screen lg:border-l border-white/20">
        <div className="p-6 border-b border-white/20 bg-gradient-to-r from-blue-500/10 to-purple-500/10">
          <h2 className="text-xl font-bold text-white flex items-center mb-2">
            <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg flex items-center justify-center mr-3">
              <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 13V5a2 2 0 00-2-2H4a2 2 0 00-2 2v8a2 2 0 002 2h3l3 3 3-3h3a2 2 0 002-2zM5 7a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1zm1 3a1 1 0 100 2h3a1 1 0 100-2H6z" clipRule="evenodd" />
              </svg>
            </div>
            Interview Transcript
          </h2>
          <p className="text-sm text-gray-300">Real-time conversation log</p>
        </div>
        
        <div 
          ref={transcriptRef}
          className="flex-1 overflow-y-auto p-6 space-y-6 bg-gradient-to-b from-white/5 to-white/10"
          style={{ scrollBehavior: 'smooth' }}
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'ai' ? 'justify-start' : 'justify-end'} animate-fadeIn`}
            >
              <div
                className={`max-w-[85%] p-5 rounded-3xl shadow-lg backdrop-blur-sm border ${
                  message.type === 'ai'
                    ? 'bg-gradient-to-r from-purple-500/90 to-blue-600/90 text-white rounded-tl-sm border-purple-400/30'
                    : 'bg-white/90 text-gray-800 border-white/30 rounded-tr-sm'
                }`}
              >
                <div className="flex items-center mb-3">
                  <div className={`w-3 h-3 rounded-full mr-3 ${message.type === 'ai' ? 'bg-white' : 'bg-blue-500'}`}></div>
                  <span className={`text-xs font-bold uppercase tracking-wide ${message.type === 'ai' ? 'text-purple-100' : 'text-gray-600'}`}>
                    {message.type === 'ai' ? 'AI Interviewer' : 'You'}
                  </span>
                </div>
                <p className={`text-sm leading-relaxed ${message.type === 'ai' ? 'text-white' : 'text-gray-800'}`}>
                  {message.content}
                </p>
                <div className={`text-xs mt-3 ${message.type === 'ai' ? 'text-purple-200' : 'text-gray-500'}`}>
                  {message.timestamp.toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}
          
          {isListening && (
            <div className="flex justify-end animate-fadeIn">
              <div className="bg-blue-500/20 backdrop-blur-sm border-2 border-blue-400/30 rounded-3xl rounded-tr-sm p-5 max-w-[85%]">
                <div className="flex items-center">
                  <div className="flex space-x-2 mr-4">
                    <div className="w-3 h-3 bg-blue-400 rounded-full animate-bounce"></div>
                    <div className="w-3 h-3 bg-blue-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                    <div className="w-3 h-3 bg-blue-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                  </div>
                  <span className="text-blue-200 text-sm font-semibold">Listening...</span>
                </div>
              </div>
            </div>
          )}
          
          {isLoading && (
            <div className="flex justify-start animate-fadeIn">
              <div className="bg-gradient-to-r from-purple-500/90 to-blue-600/90 text-white p-5 rounded-3xl rounded-tl-sm shadow-lg max-w-[85%] backdrop-blur-sm border border-purple-400/30">
                <div className="flex items-center">
                  <div className="flex space-x-2 mr-4">
                    <div className="w-3 h-3 bg-white rounded-full animate-bounce"></div>
                    <div className="w-3 h-3 bg-white rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                    <div className="w-3 h-3 bg-white rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                  </div>
                  <span className="text-white text-sm font-semibold">AI is thinking...</span>
                </div>
              </div>
            </div>
          )}
        </div>
        
        {error && (
          <div className="p-6 bg-red-500/10 backdrop-blur-sm border-t border-red-400/30">
            <div className="flex items-center mb-3">
              <div className="w-8 h-8 bg-red-500/20 rounded-lg flex items-center justify-center mr-3">
                <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <p className="text-sm font-bold text-red-300">Error occurred</p>
            </div>
            <p className="text-sm text-red-200 mb-4">{error}</p>
            <button
              onClick={retryLastMessage}
              className="text-sm bg-red-500/20 hover:bg-red-500/30 text-red-200 px-4 py-2 rounded-lg transition-colors duration-200 border border-red-400/30 hover:border-red-400/50"
            >
              Retry last message
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
