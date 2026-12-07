import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Calculator,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  LogIn,
  Maximize2,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { buildGroundedAiContext } from '@/analytics/aiContextBuilder';
import { Button, ConfirmDialog, Modal } from '@/components/ui';
import { QuickDataSheetUpload } from '@/components/upload/QuickDataSheetUpload';
import { useAuth } from '@/context/useAuth';
import { useWorkspace } from '@/context/useWorkspace';
import { useSpeechInput } from '@/hooks/useSpeechInput';
import { getTranslations } from '@/i18n/translations';
import { formatMetricValue } from '@/lib/formatters';
import { supabase } from '@/lib/supabase';
import {
  askAiAssistant,
  buildDeterministicMetricLookup,
  createLocalAiMessage,
} from '@/services/aiService';
import type { AiChatMessage } from '@/types/ai';
import { ExplainabilityCard } from './ExplainabilityCard';

export interface RightAiPanelProps {
  onClose: () => void;
}

export function RightAiPanel({ onClose }: RightAiPanelProps) {
  const { user } = useAuth();
  const {
    businessProfile,
    activeAnalysisDatasets,
    dateRange,
    clvAssumptions,
    computedMetrics,
    workspacePreferences,
  } = useWorkspace();

  const t = getTranslations(workspacePreferences.language);

  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [isPoppedOut, setIsPoppedOut] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [lastEdgeOffline, setLastEdgeOffline] = useState(false);

  const {
    isListening,
    micError,
    toggleListening,
  } = useSpeechInput(workspacePreferences.language, (spoken) => {
    setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
  });

  const rev = computedMetrics.find((m) => m.id === 'revenue');
  const gpMargin = computedMetrics.find((m) => m.id === 'gross_profit_margin');
  const headlineSummary = {
    revenue:
      rev?.status === 'computed'
        ? formatMetricValue(
            rev.value,
            rev.unit,
            businessProfile.currency,
            workspacePreferences.metrics
          )
        : 'N/A',
    margin:
      gpMargin?.status === 'computed'
        ? formatMetricValue(
            gpMargin.value,
            gpMargin.unit,
            businessProfile.currency,
            workspacePreferences.metrics
          )
        : 'N/A',
  };

  const statusMeta = !supabase
    ? { dot: 'bg-amber-500', label: t.aiPanel.statusSetupNeeded }
    : !user
      ? { dot: 'bg-amber-500', label: t.aiPanel.statusSignInNeeded }
      : lastEdgeOffline
        ? { dot: 'bg-amber-500', label: t.aiPanel.statusEdgeOffline }
        : { dot: 'bg-emerald-500', label: t.aiPanel.statusEdgeReady };

  async function handleAsk(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || isSending) return;

    const userMsg = createLocalAiMessage({
      role: 'user',
      content: trimmed,
    });
    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');

    const context = buildGroundedAiContext(
      activeAnalysisDatasets,
      dateRange,
      businessProfile,
      clvAssumptions,
      trimmed,
      false
    );

    if (activeAnalysisDatasets.length === 0) {
      const lookup = buildDeterministicMetricLookup(trimmed, context);
      setMessages((prev) => [
        ...prev,
        createLocalAiMessage({
          role: 'error',
          errorCode: 'NO_ACTIVE_DATASET',
          content: t.aiPanel.noDataBanner,
          deterministicLookup: lookup.entries.length > 0 ? lookup : undefined,
        }),
      ]);
      return;
    }

    setIsSending(true);

    const historyForLlm = messages
      .filter((m): m is AiChatMessage & { role: 'user' | 'assistant' } => m.role !== 'error')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    const result = await askAiAssistant({
      question: trimmed,
      history: historyForLlm,
      context,
    });

    if (result.ok) {
      setLastEdgeOffline(false);
    } else if (
      result.errorCode === 'EDGE_FUNCTION_NOT_DEPLOYED' ||
      result.errorCode === 'EDGE_FUNCTION_UNREACHABLE' ||
      result.errorCode === 'LLM_NOT_CONFIGURED'
    ) {
      setLastEdgeOffline(true);
    }

    const deterministicLookup = !result.ok
      ? buildDeterministicMetricLookup(trimmed, context)
      : undefined;

    const replyMsg = result.ok
      ? createLocalAiMessage({
          role: 'assistant',
          content: result.response.directAnswer,
          explainability: result.response,
        })
      : createLocalAiMessage({
          role: 'error',
          content: result.errorMessage,
          errorCode: result.errorCode,
          deterministicLookup,
        });

    setMessages((prev) => [...prev, replyMsg]);
    setIsSending(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void handleAsk(prompt);
  }

  function handleCopyLast() {
    const last = [...messages].reverse().find((m) => m.role === 'assistant' || m.role === 'error');
    if (!last || !navigator.clipboard) return;
    const extra =
      last.deterministicLookup?.entries.map((e) => `${e.label}: ${e.value} (${e.detail})`).join('\n') ??
      '';
    void navigator.clipboard.writeText(extra ? `${last.content}\n\n${extra}` : last.content);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  }

  const panelBody = (
    <div className="flex h-full flex-col">
      {/* Greeting Bubble + Verified Data Strip */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
          {t.aiPanel.greeting}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
            <span>
              {t.aiPanel.revShort}:{' '}
              <strong className="text-slate-900">{headlineSummary.revenue}</strong>
            </span>
            <span>
              {t.aiPanel.gmShort}:{' '}
              <strong className="text-slate-900">{headlineSummary.margin}</strong>
            </span>
            <span>
              {activeAnalysisDatasets.length} {t.aiPanel.datasetsSuffix}
            </span>
          </div>
        </div>

        {activeAnalysisDatasets.length === 0 && (
          <div className="space-y-2 rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3 text-xs text-slate-700">
            <p className="leading-relaxed">{t.aiPanel.noDataBanner}</p>
            <div className="flex flex-wrap gap-1.5">
              <QuickDataSheetUpload variant="button" buttonLabel={t.aiPanel.uploadCsvBtn} />
            </div>
          </div>
        )}

        {!supabase && (
          <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
            <strong>AI Key Unconfigured:</strong> Configure Supabase &amp; server{' '}
            <code>GEMINI_API_KEY</code> secret for live responses (never simulated).
          </div>
        )}

        {/* Suggested Questions List — clicking immediately asks */}
        {messages.length === 0 ? (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">
              {t.aiPanel.suggestedQuestionsTitle}
            </p>
            {t.aiPanel.quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void handleAsk(q)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:border-[var(--bi-brand-primary)] hover:text-slate-900"
              >
                <span className="truncate">{q}</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div
                  key={msg.id}
                  className="ml-auto max-w-[90%] rounded-xl bg-gradient-to-r from-[#5e4dff] to-[#8b5cf6] px-3 py-2 text-xs text-white shadow-xs"
                >
                  {msg.content}
                </div>
              ) : msg.role === 'error' ? (
                <div key={msg.id} className="space-y-2">
                  {msg.deterministicLookup && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <Calculator className="h-3.5 w-3.5 text-[var(--bi-brand-primary)]" />
                        {t.aiPanel.lookupTitle}
                      </p>
                      <p className="mt-1 leading-relaxed text-slate-700">
                        {msg.deterministicLookup.summary}
                      </p>
                      {msg.deterministicLookup.entries.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {msg.deterministicLookup.entries.map((entry) => (
                            <div
                              key={`${entry.label}-${entry.value}`}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-slate-700">{entry.label}</span>
                                <span className="font-mono font-bold text-slate-900">
                                  {entry.value}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[10px] text-slate-500">{entry.detail}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                    <p className="mb-1 flex items-center gap-1 font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      {msg.errorCode ?? 'AI_UNAVAILABLE'}
                    </p>
                    <p>{msg.content}</p>
                    {msg.errorCode === 'NO_ACTIVE_DATASET' && (
                      <div className="mt-2">
                        <QuickDataSheetUpload variant="button" buttonLabel={t.aiPanel.uploadCsvBtn} />
                      </div>
                    )}
                    {msg.errorCode === 'AUTH_REQUIRED_FOR_AI' && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Link
                          to="/login"
                          className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 px-2 py-1 text-[11px] font-semibold hover:bg-amber-500/10"
                        >
                          <LogIn className="h-3 w-3" />
                          {t.aiPanel.signInAction}
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              ) : msg.explainability ? (
                <ExplainabilityCard
                  key={msg.id}
                  payload={msg.explainability}
                  onSelectClarification={(q) => void handleAsk(q)}
                />
              ) : (
                <div
                  key={msg.id}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800"
                >
                  {msg.content}
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Quick Follow-Up Suggestions Strip when thread is active */}
      {messages.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2">
          {t.aiPanel.quickPrompts.slice(0, 3).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void handleAsk(q)}
              className="shrink-0 cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-700 hover:border-[var(--bi-brand-primary)] hover:text-slate-900"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Bottom Composer & Action Toolbar */}
      <div className="border-t border-slate-200 p-3">
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <label htmlFor="right-ai-input" className="sr-only">
            {t.common.aiAssistant}
          </label>
          <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
            <textarea
              id="right-ai-input"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleAsk(prompt);
                }
              }}
              placeholder={t.common.askPlaceholder}
              disabled={isSending}
              className="w-full resize-none bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={toggleListening}
              disabled={isSending}
              aria-label={isListening ? 'Stop voice input' : 'Start voice microphone'}
              title={isListening ? 'Stop listening' : 'Speak your question'}
              className={[
                'shrink-0 cursor-pointer rounded-lg border p-1.5 transition-colors',
                isListening
                  ? 'animate-pulse border-red-400 bg-red-500/15 text-red-600'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              ].join(' ')}
            >
              {isListening ? (
                <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSending}
              disabled={!prompt.trim() || isSending}
              aria-label={t.common.askButton}
              className="shrink-0 bg-gradient-to-r from-[#5e4dff] to-[#8b5cf6]"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
          {micError && (
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
              {micError}
            </p>
          )}
        </form>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsPoppedOut(true)}
              aria-label={t.common.popOut}
              title={t.common.popOut}
              className="cursor-pointer rounded-md p-1.5 hover:bg-slate-100 hover:text-slate-900"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCopyLast}
              disabled={messages.length === 0}
              aria-label={t.aiPanel.copyResponse}
              title={t.aiPanel.copyResponse}
              className="cursor-pointer rounded-md p-1.5 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
            >
              {copiedId ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <Link
              to="/ai-assistant"
              title={t.aiPanel.openFullAi}
              aria-label={t.aiPanel.openFullAi}
              className="rounded-md p-1.5 hover:bg-slate-100 hover:text-slate-900"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            type="button"
            disabled={messages.length === 0}
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Trash2 className="h-3 w-3" />
            {t.aiPanel.clearChat}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex h-full flex-col border-l border-slate-200 bg-white">
        {/* Right Panel Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5e4dff] to-[#8b5cf6] text-white shadow-sm">
              <Bot className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-xs font-bold tracking-tight text-slate-900">
                {t.common.aiAssistant}
              </span>
              <span className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                {statusMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsPoppedOut(true)}
              aria-label={t.common.popOut}
              title={t.common.popOut}
              className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.closeAiPanel}
              title={t.common.closeAiPanel}
              className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1">{panelBody}</div>
      </div>

      {/* Pop-Out Modal for Detached AI Assistant Window */}
      <Modal
        isOpen={isPoppedOut}
        onClose={() => setIsPoppedOut(false)}
        title={t.common.aiAssistant}
        description="Detached Pop-Out AI Workspace — verified calculations with zero fabricated data."
        size="lg"
      >
        <div className="h-[62vh] overflow-hidden rounded-xl border border-slate-200">{panelBody}</div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setMessages([]);
          setConfirmClearOpen(false);
        }}
        title={t.aiPanel.clearChat}
        description="Remove messages in this quick AI sidekick panel? Your saved workspace datasets and reports are unaffected."
        confirmLabel={t.aiPanel.clearChat}
        tone="danger"
      />
    </>
  );
}
