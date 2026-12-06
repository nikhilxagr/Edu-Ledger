import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, CornerDownLeft } from 'lucide-react';
import { MealType } from '../../types';
import { ParsedVoiceAction, parseVoiceExpenseCommand } from '../../utils/voiceCommandParser';

interface VoiceCommandBarProps {
  selectedDate: string;
  mealRates: Record<MealType, number>;
  onExecuteActions: (actions: ParsedVoiceAction[], targetDate: string) => Promise<void>;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: any) => void) | null;
  onerror: ((ev: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export const VoiceCommandBar: React.FC<VoiceCommandBarProps> = ({
  selectedDate,
  mealRates,
  onExecuteActions,
}) => {
  const [commandText, setCommandText] = useState('');
  const [listening, setListening] = useState(false);
  const [autoSaveVoice, setAutoSaveVoice] = useState(true);
  const [speakConfirmation, setSpeakConfirmation] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);

  const speechCtor = useMemo<SpeechRecognitionCtor | null>(() => {
    if (typeof window === 'undefined') return null;
    return (
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      null
    );
  }, []);

  const parsed = useMemo(() => {
    if (!commandText.trim()) return null;
    return parseVoiceExpenseCommand(commandText, { selectedDate, mealRates });
  }, [commandText, selectedDate, mealRates]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const speak = (text: string) => {
    if (!speakConfirmation || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-IN';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore TTS errors
    }
  };

  const runActions = async (textToRun: string) => {
    const result = parseVoiceExpenseCommand(textToRun, { selectedDate, mealRates });
    if (result.actions.length === 0) {
      setVoiceError('Could not detect a meal or expense amount. Try: "Breakfast 2 plate and dinner 2 plate".');
      return;
    }
    setVoiceError(null);
    setExecuting(true);
    try {
      await onExecuteActions(result.actions, result.targetDate);
      const confirmationText = `Added ${result.actions.map((a) => a.summary).join(' and ')}`;
      speak(confirmationText);
      setCommandText('');
    } catch (err: any) {
      setVoiceError(err?.message || 'Failed to apply voice command.');
    } finally {
      setExecuting(false);
    }
  };

  const toggleListening = () => {
    if (!speechCtor) {
      setVoiceError('Voice microphone is not supported in this browser. Type your command below instead.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setVoiceError(null);
    const recognition = new speechCtor();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      let transcript = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) isFinal = true;
      }
      setCommandText(transcript.trim());
      if (isFinal && autoSaveVoice && transcript.trim()) {
        void runActions(transcript.trim());
      }
    };

    recognition.onerror = (event: any) => {
      setVoiceError(
        event?.error === 'not-allowed'
          ? 'Microphone access was denied. Enable mic permission or type the command directly.'
          : 'Could not hear clearly. Try speaking closer to your microphone.'
      );
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Mic className="w-4 h-4 text-neutral-700 shrink-0" strokeWidth={1.5} />
          <span className="text-xs sm:text-sm font-medium text-neutral-900 truncate">
            Voice Quick Entry
          </span>
          <span className="hidden md:inline text-xs text-neutral-500">
            · e.g. &ldquo;Breakfast 50 and dinner 70&rdquo;
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-neutral-600 shrink-0">
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSaveVoice}
              onChange={(e) => setAutoSaveVoice(e.target.checked)}
              className="rounded border-neutral-300 text-neutral-900"
            />
            <span className="hidden sm:inline">Auto-save</span>
          </label>
          <button
            type="button"
            onClick={() => setSpeakConfirmation((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-neutral-700 hover:bg-neutral-100"
            title={speakConfirmation ? 'Mute spoken feedback' : 'Enable spoken feedback'}
          >
            {speakConfirmation ? (
              <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <VolumeX className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
            <span>{speakConfirmation ? 'Sound' : 'Muted'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <button
          type="button"
          onClick={toggleListening}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors border shrink-0 ${
            listening
              ? 'border-rose-300 bg-rose-600 text-white'
              : 'border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800'
          }`}
        >
          {listening ? (
            <>
              <MicOff className="w-4 h-4" strokeWidth={1.5} />
              Listening... Stop
            </>
          ) : (
            <>
              <Mic className="w-4 h-4" strokeWidth={1.5} />
              Speak
            </>
          )}
        </button>

        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={commandText}
            onChange={(e) => setCommandText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && commandText.trim()) {
                e.preventDefault();
                void runActions(commandText);
              }
            }}
            placeholder='Try: "Breakfast 50 and dinner 35"'
            className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 pr-20 text-xs sm:text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none"
          />
          {commandText.trim() && (
            <button
              type="button"
              disabled={executing}
              onClick={() => void runActions(commandText)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              <CornerDownLeft className="w-3 h-3" strokeWidth={1.5} />
              {executing ? 'Saving...' : 'Apply'}
            </button>
          )}
        </div>
      </div>

      {voiceError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {voiceError}
        </div>
      )}

      {parsed && parsed.actions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-medium text-neutral-500">
            Detected for {parsed.targetDate}:
          </span>
          {parsed.actions.map((action, idx) => (
            <span
              key={`${action.summary}-${idx}`}
              className="inline-flex items-center rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 tabular-nums"
            >
              {action.summary}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
