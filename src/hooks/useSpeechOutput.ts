import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeterministicLookupResult, ExplainableAiResponse } from '@/types/ai';
import type { LanguageCode } from '@/types/bi';

const AUTO_VOICE_STORAGE_KEY = 'clarionbi_ai_auto_voice_v1';

const SPEECH_LOCALE_MAP: Record<LanguageCode, string> = {
  en: 'en-US',
  hi: 'hi-IN',
  kn: 'kn-IN',
  te: 'te-IN',
  ta: 'ta-IN',
  mr: 'mr-IN',
};

function hasSpeechSynthesis(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis?.speak === 'function' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function loadAutoVoicePreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AUTO_VOICE_STORAGE_KEY);
    if (raw === 'false') return false;
  } catch {
    // ignore storage access errors
  }
  return true;
}

function cleanTextForSpeech(input: string): string {
  return input
    .replace(/[`*_#]/g, '')
    .replace(/\s*→\s*/g, ' to ')
    .replace(/\s*•\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

const SPEECH_CONNECTORS: Record<
  LanguageCode,
  { isWord: string; supportingPrefix: string; actionPrefix: string }
> = {
  en: { isWord: 'is', supportingPrefix: 'Key supporting metrics:', actionPrefix: 'Recommended action:' },
  hi: { isWord: 'है', supportingPrefix: 'मुख्य सहायक मेट्रिक्स:', actionPrefix: 'सुझावित कार्रवाई:' },
  kn: { isWord: 'ಆಗಿದೆ', supportingPrefix: 'ಪ್ರಮುಖ ಪೂರಕ ಮೆಟ್ರಿಕ್‌ಗಳು:', actionPrefix: 'ಶಿಫಾರಸು ಮಾಡಿದ ಕ್ರಮ:' },
  te: { isWord: 'ఉంది', supportingPrefix: 'ముఖ్య సహాయక మెట్రిక్స్:', actionPrefix: 'సిఫార్సు చేసిన చర్య:' },
  ta: { isWord: 'உள்ளது', supportingPrefix: 'முக்கிய ஆதார அளவீடுகள்:', actionPrefix: 'பரிந்துரைக்கப்பட்ட நடவடிக்கை:' },
  mr: { isWord: 'आहे', supportingPrefix: 'मुख्य सहाय्यक मेट्रिक्स:', actionPrefix: 'शिफारस केलेली कृती:' },
};

/**
 * Formats an explainable AI response into a clear, concise spoken summary.
 */
export function buildSpokenAiText(
  payload: ExplainableAiResponse,
  language: LanguageCode = 'en'
): string {
  const c = SPEECH_CONNECTORS[language] ?? SPEECH_CONNECTORS.en;
  const parts: string[] = [payload.directAnswer];

  if (payload.evidence.length > 0) {
    const topEvidence = payload.evidence
      .slice(0, 2)
      .map((item) => `${item.metricName} ${c.isWord} ${item.value}`)
      .join(', ');
    if (topEvidence) {
      parts.push(`${c.supportingPrefix} ${topEvidence}.`);
    }
  }

  if (payload.recommendations.length > 0 && payload.recommendations[0]?.suggestedAction) {
    parts.push(`${c.actionPrefix} ${payload.recommendations[0].suggestedAction}`);
  }

  return cleanTextForSpeech(parts.join(' '));
}

/**
 * Formats a verified deterministic metric readout into natural speech when live AI is offline.
 */
export function buildSpokenLookupText(
  lookup: DeterministicLookupResult,
  language: LanguageCode = 'en'
): string {
  const c = SPEECH_CONNECTORS[language] ?? SPEECH_CONNECTORS.en;
  const topEntries = lookup.entries
    .slice(0, 3)
    .map((entry) => `${entry.label} ${c.isWord} ${entry.value}`)
    .join('. ');
  return cleanTextForSpeech(topEntries ? `${lookup.summary} ${topEntries}.` : lookup.summary);
}

/**
 * Web Speech Synthesis hook so AI Assistant answers can be heard as voice messages
 * automatically after each reply or replayed on demand.
 */
export function useSpeechOutput(language: LanguageCode) {
  const [autoSpeak, setAutoSpeak] = useState<boolean>(loadAutoVoicePreference);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const isSupported = hasSpeechSynthesis();

  const stopSpeaking = useCallback(() => {
    activeUtteranceRef.current = null;
    if (hasSpeechSynthesis()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore cancel errors in restricted environments
      }
    }
    setSpeakingMessageId(null);
  }, []);

  useEffect(() => {
    return () => {
      if (hasSpeechSynthesis()) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const speakMessage = useCallback(
    (messageId: string, rawText: string) => {
      const cleaned = cleanTextForSpeech(rawText);
      if (!cleaned) return;

      if (!hasSpeechSynthesis()) {
        setVoiceError('Voice playback is not supported in this browser. Try Chrome or Edge.');
        return;
      }

      setVoiceError(null);
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleaned);
        const locale = SPEECH_LOCALE_MAP[language] ?? 'en-US';
        utterance.lang = locale;
        utterance.rate = 1;
        utterance.pitch = 1;

        if (typeof window.speechSynthesis.getVoices === 'function') {
          const voices = window.speechSynthesis.getVoices();
          const langPrefix = locale.split('-')[0].toLowerCase();
          const matchedVoice =
            voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ??
            voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
          if (matchedVoice) {
            utterance.voice = matchedVoice;
          }
        }

        utterance.onstart = () => {
          setSpeakingMessageId(messageId);
        };
        utterance.onend = () => {
          if (activeUtteranceRef.current === utterance) {
            activeUtteranceRef.current = null;
            setSpeakingMessageId(null);
          }
        };
        utterance.onerror = (event) => {
          if (activeUtteranceRef.current === utterance) {
            activeUtteranceRef.current = null;
            setSpeakingMessageId(null);
          }
          if (event.error !== 'interrupted' && event.error !== 'canceled') {
            setVoiceError(
              'Browser blocked automatic audio playback. Click Listen on any answer to play the voice message.'
            );
          }
        };

        activeUtteranceRef.current = utterance;
        setSpeakingMessageId(messageId);
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeakingMessageId(null);
        setVoiceError('Unable to play voice message in this browser.');
      }
    },
    [language]
  );

  const toggleMessageSpeech = useCallback(
    (messageId: string, text: string) => {
      if (speakingMessageId === messageId) {
        stopSpeaking();
        return;
      }
      speakMessage(messageId, text);
    },
    [speakingMessageId, speakMessage, stopSpeaking]
  );

  const toggleAutoSpeak = useCallback(() => {
    setVoiceError(null);
    setAutoSpeak((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_VOICE_STORAGE_KEY, String(next));
      } catch {
        // ignore storage quota errors
      }
      if (!next) {
        stopSpeaking();
      }
      return next;
    });
  }, [stopSpeaking]);

  return {
    isSupported,
    autoSpeak,
    speakingMessageId,
    voiceError,
    speakMessage,
    toggleMessageSpeech,
    stopSpeaking,
    toggleAutoSpeak,
  };
}
