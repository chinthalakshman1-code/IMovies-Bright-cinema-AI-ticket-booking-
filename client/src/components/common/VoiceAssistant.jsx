import { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Sparkles, X, Send, Volume2, VolumeX, Bot } from 'lucide-react';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';

const VoiceAssistant = () => {
  const {
    isOpen,
    setIsOpen,
    isListening,
    transcript,
    lastReply,
    history,
    voiceOutputEnabled,
    setVoiceOutputEnabled,
    startListening,
    stopListening,
    executeCommand,
    getSuggestedPrompts,
  } = useVoiceAssistant();

  const [typedCommand, setTypedCommand] = useState('');
  const inputRef = useRef(null);
  const suggestions = getSuggestedPrompts();

  useEffect(() => {
    if (isOpen && !isListening) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, isListening]);

  const handleSendText = (e) => {
    e.preventDefault();
    if (!typedCommand.trim()) return;
    executeCommand(typedCommand.trim());
    setTypedCommand('');
  };

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-50 no-print flex flex-col items-end gap-3">
      {isOpen && (
        <div className="w-[calc(100vw-2rem)] sm:w-[395px] bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#4F46E5] px-5 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-white/20 flex items-center justify-center">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div>
                <p className="font-display font-bold text-sm text-white leading-tight">
                  IMovies AI Voice Assistant
                </p>
                <p className="text-[11px] text-white/90">
                  {isListening ? 'Listening... speak your command' : 'Fast voice & tap booking'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setVoiceOutputEnabled((v) => !v)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white"
                title={voiceOutputEnabled ? 'Mute voice reply' : 'Enable voice reply'}
              >
                {voiceOutputEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white"
                aria-label="Close voice assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3.5 max-h-[410px] overflow-y-auto bg-[#F8FAFC]">
            {/* Live Mic & Response Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center gap-3 shadow-sm">
              <button
                onClick={startListening}
                className={`relative h-11 w-11 rounded-full flex items-center justify-center shrink-0 transition ${
                  isListening
                    ? 'bg-[#E11D48] text-white shadow-lg shadow-rose-500/40'
                    : 'bg-rose-50 hover:bg-[#E11D48] text-[#E11D48] hover:text-white border border-rose-200'
                }`}
                title="Tap to Speak"
              >
                {isListening && (
                  <span className="absolute inset-0 rounded-full bg-[#E11D48] voice-ring-anim" />
                )}
                {isListening ? (
                  <Mic className="h-5 w-5 relative z-10" />
                ) : (
                  <MicOff className="h-5 w-5" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wider font-bold text-[#E11D48]">
                  {isListening ? 'Listening Live (Tap mic to run)' : 'Assistant'}
                </p>
                <p className="text-xs text-slate-700 mt-0.5 leading-relaxed font-medium">
                  {isListening
                    ? transcript || 'Speak clearly e.g. "Book 2 Gold seats for RRR"...'
                    : lastReply}
                </p>
              </div>
              {isListening && transcript && (
                <button
                  type="button"
                  onClick={() => stopListening(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold shrink-0"
                >
                  Run
                </button>
              )}
            </div>

            {/* Suggested Voice Chips */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-[#E11D48]" /> Instant Voice / Tap Commands
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => executeCommand(cmd)}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-[11px] font-medium text-slate-700 hover:text-[#E11D48] transition shadow-2xs"
                  >
                    &ldquo;{cmd}&rdquo;
                  </button>
                ))}
              </div>
            </div>

            {/* Recent History */}
            {history.length > 0 && (
              <div className="space-y-2 border-t border-slate-200 pt-2.5">
                {history.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="text-[11px] space-y-0.5 bg-white border border-slate-200 rounded-xl p-2.5"
                  >
                    <p className="text-slate-900 font-semibold">You: {item.user}</p>
                    <p className="text-slate-600">AI: {item.bot}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Text Command Input */}
            <form onSubmit={handleSendText} className="flex gap-2 pt-1">
              <input
                ref={inputRef}
                type="text"
                value={typedCommand}
                onChange={(e) => setTypedCommand(e.target.value)}
                placeholder="Type any command (e.g. Select A1 A2)..."
                className="flex-1 bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#E11D48]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl btn-primary-glow text-white"
                aria-label="Run command"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Trigger */}
      <button
        onClick={() => (isOpen ? startListening() : setIsOpen(true))}
        title="IMovies AI Voice Assistant (Ctrl+Shift+V)"
        className="hidden md:inline-flex relative items-center gap-2.5 px-4 py-3.5 rounded-full btn-primary-glow text-white font-display font-bold text-xs shadow-2xl float-anim"
      >
        {isListening && (
          <span className="absolute inset-0 rounded-full bg-[#E11D48] voice-ring-anim" />
        )}
        <Mic className="h-4 w-4 relative z-10" />
        <span className="relative z-10">
          {isListening ? 'Listening...' : 'AI Voice Book'}
        </span>
      </button>
    </div>
  );
};

export default VoiceAssistant;
