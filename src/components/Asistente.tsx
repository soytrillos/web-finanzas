import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MessageCircle, X, Send, Loader2, Bot, User, Sparkles, Volume2, VolumeX, Mic, MicOff } from 'lucide-react';
import { aiApi, ChatMessage, AntExpenseResult } from '../api';

const SUGGESTED_QUESTIONS = [
  '¿Cuál deuda me conviene pagar primero?',
  '¿Cómo puedo reducir mi retención en la fuente?',
  '¿Estoy gastando demasiado en alguna categoría?',
  '¿Cuánto debería tener en mi fondo de emergencia?',
];

const SpeechRecognitionAPI =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

function speak(text: string, enabled: boolean) {
  if (!enabled || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'es-CO';
  const voices = window.speechSynthesis.getVoices();
  const esVoice = voices.find(v => v.lang.startsWith('es'));
  if (esVoice) utter.voice = esVoice;
  utter.rate = 1;
  utter.pitch = 1;
  window.speechSynthesis.speak(utter);
}

export function Asistente() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [hasAlert, setHasAlert] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const injectAlert = useCallback((result: AntExpenseResult) => {
    const alertMsg: ChatMessage = {
      role: 'assistant',
      content: `🐜 ${result.message}`,
    };
    setMessages(prev => [...prev, alertMsg]);
    setIsOpen(true);
    setHasAlert(true);
    setTimeout(() => setHasAlert(false), 4000);
    speak(result.message, ttsEnabled);
  }, [ttsEnabled]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<AntExpenseResult>).detail;
      if (detail?.isAntExpense) {
        injectAlert(detail);
      }
    };
    window.addEventListener('ant-expense-detected', handler);
    return () => window.removeEventListener('ant-expense-detected', handler);
  }, [injectAlert]);

  useEffect(() => {
    window.speechSynthesis?.getVoices();
  }, []);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = { role: 'user', content: text.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const { reply } = await aiApi.chat(text.trim(), [...messages, userMsg]);
      setMessages(prev => [...prev, { role: 'assistant', content: reply }]);
      speak(reply, ttsEnabled);
    } catch {
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: 'Error al conectar con el asistente. Intenta de nuevo.' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const toggleListening = () => {
    if (!SpeechRecognitionAPI) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = 'es-CO';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(prev => (prev ? prev + ' ' + transcript : transcript));
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className={`fixed bottom-6 right-6 w-14 h-14 bg-[#635bff] hover:bg-[#5851db] text-white rounded-full shadow-lg shadow-[#635bff]/30 flex items-center justify-center z-50 transition-transform hover:scale-105 ${
            hasAlert ? 'animate-bounce ring-4 ring-amber-400' : ''
          }`}
          title="Asistente financiero IA"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-6 right-6 w-[380px] max-w-[calc(100vw-3rem)] h-[520px] max-h-[calc(100vh-6rem)] bg-white rounded-2xl shadow-2xl border border-[#e2e8f0] flex flex-col z-50 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#635bff] to-[#5851db] px-4 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-white">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Asistente Financiero</p>
                <p className="text-[10px] text-white/70">Powered by HuggingFace</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setTtsEnabled(!ttsEnabled)}
                className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
                title={ttsEnabled ? 'Desactivar voz' : 'Activar voz'}
              >
                {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center py-6">
                <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center mx-auto mb-3">
                  <Bot className="w-6 h-6 text-[#635bff]" />
                </div>
                <p className="text-sm font-medium text-[#0a2540] mb-1">Hola, soy tu asesor financiero</p>
                <p className="text-xs text-[#8792a2] mb-4">
                  Pregúntame sobre tus finanzas, deudas, impuestos o estrategias de ahorro.
                </p>
                <div className="space-y-2">
                  {SUGGESTED_QUESTIONS.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(q)}
                      className="w-full text-left text-xs px-3 py-2 bg-[#f8fafc] hover:bg-indigo-50 text-[#425466] hover:text-[#635bff] rounded-lg border border-[#e2e8f0] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-full bg-indigo-50 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5 text-[#635bff]" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-xl text-sm ${
                    msg.role === 'user'
                      ? 'bg-[#635bff] text-white rounded-br-sm'
                      : msg.content.startsWith('🐜')
                        ? 'bg-amber-50 text-amber-900 border border-amber-300 rounded-bl-sm'
                        : 'bg-[#f8fafc] text-[#0a2540] border border-[#e2e8f0] rounded-bl-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                </div>
                {msg.role === 'user' && (
                  <div className="w-7 h-7 rounded-full bg-[#0a2540] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 text-white" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2 justify-start">
                <div className="w-7 h-7 rounded-full bg-indigo-50 flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5 text-[#635bff]" />
                </div>
                <div className="bg-[#f8fafc] border border-[#e2e8f0] px-3 py-2 rounded-xl rounded-bl-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-[#635bff]" />
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 border-t border-[#e2e8f0] shrink-0">
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Escribe o dicta tu pregunta..."
                className="flex-1 px-3 py-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#635bff] focus:border-transparent"
                disabled={isLoading}
              />
              {SpeechRecognitionAPI && (
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`px-3 py-2 rounded-lg transition-colors ${
                    isListening
                      ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                      : 'bg-[#f8fafc] hover:bg-gray-100 text-[#425466] border border-[#e2e8f0]'
                  }`}
                  title={isListening ? 'Detener dictado' : 'Dictar mensaje'}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="px-3 py-2 bg-[#635bff] hover:bg-[#5851db] text-white rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
