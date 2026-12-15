import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bot,
  Calculator,
  LogIn,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { buildGroundedAiContext } from '@/analytics/aiContextBuilder';
import { ExplainabilityCard } from '@/components/ai/ExplainabilityCard';
import { EmptyDatasetState } from '@/components/dashboard/EmptyDatasetState';
import { PageHeader } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FeaturePopOutModal,
  Input,
  LoadingIndicator,
  Modal,
  PopOutButton,
  Select,
} from '@/components/ui';
import { useAuth } from '@/context/useAuth';
import { ALL_USER_DATASETS_ID } from '@/context/WorkspaceContext';
import { useWorkspace } from '@/context/useWorkspace';
import { useSpeechInput } from '@/hooks/useSpeechInput';
import {
  buildSpokenAiText,
  buildSpokenLookupText,
  useSpeechOutput,
} from '@/hooks/useSpeechOutput';
import { getTranslations } from '@/i18n/translations';
import { supabase } from '@/lib/supabase';
import {
  askAiAssistant,
  buildDeterministicMetricLookup,
  createAiConversationInDb,
  createLocalAiMessage,
  deleteAiConversationFromDb,
  fetchAiConversationsFromDb,
  persistAiMessageInDb,
} from '@/services/aiService';
import type { AiChatMessage, AiConversationThread } from '@/types/ai';

const SUGGESTED_QUESTIONS = [
  'Analyze this entire dataset and give actionable business solutions.',
  'What is my total revenue?',
  'What is my EBITDA?',
  'Which product generates the highest revenue?',
  'Which product has the lowest profit margin?',
  'Why did revenue decrease?',
  'Compare this month with last month.',
  'Explain my financial performance.',
  'What are the major business risks visible in this dataset?',
  'What happens if I increase the selling price by 5%?',
  'Summarize the business performance.',
  'Which metrics need attention?',
];

function createLocalThread(datasetContextId: string): AiConversationThread {
  const now = new Date().toISOString();
  return {
    id: `local-conv-${Date.now()}`,
    title: 'New Analysis Thread',
    datasetContextId,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function AiAssistantPage() {
  const { user } = useAuth();
  const {
    activeBusinessId,
    activeAnalysisDatasets,
    userDatasets,
    dateRange,
    businessProfile,
    clvAssumptions,
    workspacePreferences,
  } = useWorkspace();

  const t = getTranslations(workspacePreferences.language);

  const [contextSelection, setContextSelection] = useState<string>('workspace_active');
  const [threads, setThreads] = useState<AiConversationThread[]>([
    createLocalThread('workspace_active'),
  ]);
  const [activeThreadId, setActiveThreadId] = useState<string>(threads[0].id);
  const [prompt, setPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [popOutContextOpen, setPopOutContextOpen] = useState(false);

  const {
    isListening,
    micError,
    toggleListening,
  } = useSpeechInput(workspacePreferences.language, (spoken) => {
    setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
  });

  const {
    autoSpeak,
    speakingMessageId,
    voiceError,
    speakMessage,
    toggleMessageSpeech,
    stopSpeaking,
    toggleAutoSpeak,
  } = useSpeechOutput(workspacePreferences.language);

  // Load persisted AI conversations from Supabase when authenticated
  useEffect(() => {
    if (!user || !activeBusinessId || !supabase) return;
    let mounted = true;
    fetchAiConversationsFromDb(activeBusinessId)
      .then((dbThreads) => {
        if (!mounted || dbThreads.length === 0) return;
        setThreads(dbThreads);
        setActiveThreadId(dbThreads[0].id);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [user, activeBusinessId]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId]
  );

  // Resolve Dataset Context Selector cleanly (supports workspace active, specific user dataset, or all user)
  const { selectedDatasets } = useMemo(() => {
    if (contextSelection === ALL_USER_DATASETS_ID && userDatasets.length > 0) {
      return { selectedDatasets: userDatasets };
    }
    if (contextSelection !== 'workspace_active') {
      const match = userDatasets.find((d) => d.id === contextSelection);
      if (match) return { selectedDatasets: [match] };
    }
    return { selectedDatasets: activeAnalysisDatasets };
  }, [contextSelection, userDatasets, activeAnalysisDatasets]);

  const previewContext = useMemo(
    () =>
      buildGroundedAiContext(
        selectedDatasets,
        dateRange,
        businessProfile,
        clvAssumptions,
        prompt,
        false
      ),
    [selectedDatasets, dateRange, businessProfile, clvAssumptions, prompt]
  );

  function handleNewConversation() {
    stopSpeaking();
    const next = createLocalThread(contextSelection);
    setThreads((prev) => [next, ...prev]);
    setActiveThreadId(next.id);
    setPrompt('');
  }

  async function handleConfirmClearConversation() {
    stopSpeaking();
    if (!activeThread) return;
    if (user && supabase && !activeThread.id.startsWith('local-conv-')) {
      await deleteAiConversationFromDb(activeThread.id).catch(() => undefined);
    }

    const remaining = threads.filter((t) => t.id !== activeThread.id);
    if (remaining.length === 0) {
      const fresh = createLocalThread(contextSelection);
      setThreads([fresh]);
      setActiveThreadId(fresh.id);
    } else {
      setThreads(remaining);
      setActiveThreadId(remaining[0].id);
    }
    setClearModalOpen(false);
  }

  async function submitQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || selectedDatasets.length === 0 || isSending) return;

    const currentThread = activeThread ?? createLocalThread(contextSelection);
    const derivedTitle =
      currentThread.messages.length === 0
        ? trimmed.slice(0, 44) + (trimmed.length > 44 ? '…' : '')
        : currentThread.title;

    const userMsg = createLocalAiMessage({
      role: 'user',
      content: trimmed,
    });

    setThreads((prev) =>
      prev.map((t) =>
        t.id === currentThread.id
          ? {
              ...t,
              title: derivedTitle,
              updatedAt: userMsg.timestamp,
              messages: [...t.messages, userMsg],
            }
          : t
      )
    );
    setPrompt('');
    setIsSending(true);

    // Build fresh grounded context right before calling server-side Edge Function
    const groundedContext = buildGroundedAiContext(
      selectedDatasets,
      dateRange,
      businessProfile,
      clvAssumptions,
      trimmed,
      false
    );

    let persistedConvId = currentThread.id;
    if (user && activeBusinessId && supabase && currentThread.id.startsWith('local-conv-')) {
      try {
        const dbDatasetId = selectedDatasets[0] ? selectedDatasets[0].id : null;
        const createdId = await createAiConversationInDb(
          activeBusinessId,
          user.id,
          derivedTitle,
          dbDatasetId
        );
        if (createdId) {
          persistedConvId = createdId;
          setThreads((prev) =>
            prev.map((t) => (t.id === currentThread.id ? { ...t, id: createdId } : t))
          );
          setActiveThreadId(createdId);
        }
      } catch {
        // continue gracefully
      }
    }

    if (user && activeBusinessId && supabase && !persistedConvId.startsWith('local-conv-')) {
      await persistAiMessageInDb(persistedConvId, activeBusinessId, user.id, userMsg).catch(
        () => undefined
      );
    }

    const historyForLlm = currentThread.messages
      .filter((m): m is AiChatMessage & { role: 'user' | 'assistant' } => m.role !== 'error')
      .map((m) => ({ role: m.role, content: m.content }));

    const result = await askAiAssistant({
      question: trimmed,
      history: historyForLlm,
      context: groundedContext,
    });

    const deterministicLookup =
      !result.ok && groundedContext.computedMetrics.length > 0
        ? buildDeterministicMetricLookup(trimmed, groundedContext)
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

    setThreads((prev) =>
      prev.map((t) =>
        t.id === persistedConvId
          ? { ...t, updatedAt: replyMsg.timestamp, messages: [...t.messages, replyMsg] }
          : t
      )
    );

    if (user && activeBusinessId && supabase && result.ok && !persistedConvId.startsWith('local-conv-')) {
      await persistAiMessageInDb(persistedConvId, activeBusinessId, user.id, replyMsg).catch(
        () => undefined
      );
    }

    if (autoSpeak) {
      if (result.ok) {
        speakMessage(replyMsg.id, buildSpokenAiText(result.response));
      } else if (deterministicLookup && deterministicLookup.entries.length > 0) {
        speakMessage(replyMsg.id, buildSpokenLookupText(deterministicLookup));
      }
    }

    setIsSending(false);
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    void submitQuestion(prompt);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.common.aiAssistant}
        description="Ask natural-language questions backed strictly by verified pre-computed metrics through a secure server-side Edge Function."
        badge={
          <Badge tone={supabase && user ? 'brand' : 'warning'}>
            {!supabase
              ? t.aiPanel.statusSetupNeeded
              : !user
                ? t.aiPanel.statusSignInNeeded
                : t.aiPanel.statusEdgeReady}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={autoSpeak ? 'secondary' : 'outline'}
              size="sm"
              leftIcon={autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              onClick={toggleAutoSpeak}
            >
              {autoSpeak ? 'Voice Answers: On' : 'Voice Answers: Muted'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<MessageSquarePlus className="h-4 w-4" />}
              onClick={handleNewConversation}
            >
              New Conversation
            </Button>
          </div>
        }
      />

      {!supabase && (
        <AlertBanner
          tone="warning"
          title="No AI API key / Supabase Edge Function configured"
          description="ClarionBI never exposes LLM keys in frontend code and never simulates AI answers. Configure Supabase and set LLM_API_KEY in Edge Function secrets (see supabase/README.md). All other analytics modules remain 100% functional."
        />
      )}

      {supabase && !user && (
        <AlertBanner
          tone="info"
          title="Sign in to unlock live Google Gemini responses"
          description="Supabase and the server-side ai-assistant Edge Function are active, but you are currently browsing in Offline Local Preview. Sign in or create an account to send questions to Google Gemini."
          action={
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              <LogIn className="h-3.5 w-3.5" />
              {t.aiPanel.signInAction}
            </Link>
          }
        />
      )}

      {selectedDatasets.length === 0 ? (
        <EmptyDatasetState />
      ) : (
        <div className="grid gap-6 xl:grid-cols-4">
          {/* Left: Conversation History & Dataset Context Selector */}
          <div className="space-y-4 xl:col-span-1">
            <Card padding="sm">
              <CardHeader className="mb-2">
                <div>
                  <CardTitle className="text-sm">Dataset Context</CardTitle>
                  <CardDescription className="text-xs">
                    Select which data grounds the AI
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Select
                  aria-label="AI dataset context selector"
                  value={contextSelection}
                  onChange={(e) => setContextSelection(e.target.value)}
                  options={[
                    { label: 'Active Workspace Selection', value: 'workspace_active' },
                    ...(userDatasets.length > 1
                      ? [{ label: `All Uploaded (${userDatasets.length})`, value: ALL_USER_DATASETS_ID }]
                      : []),
                    ...userDatasets.map((d) => ({ label: `User: ${d.name}`, value: d.id })),
                  ]}
                />
                <div className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  <p className="font-semibold text-slate-800">{previewContext.sourceDatasetName}</p>
                  <p className="mt-0.5">
                    {previewContext.computedMetrics.length} computed metrics •{' '}
                    {previewContext.missingMetrics.length} unavailable
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card padding="sm">
              <CardHeader className="mb-2">
                <div>
                  <CardTitle className="text-sm">Conversations ({threads.length})</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {threads.map((thread) => (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setActiveThreadId(thread.id)}
                    className={[
                      'flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors',
                      thread.id === activeThread?.id
                        ? 'bg-blue-50 font-semibold text-[var(--bi-brand-primary)]'
                        : 'text-slate-700 hover:bg-slate-100',
                    ].join(' ')}
                  >
                    <span className="truncate">{thread.title}</span>
                    <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                      {thread.messages.length}
                    </span>
                  </button>
                ))}

                {activeThread && activeThread.messages.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    fullWidth
                    className="mt-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => setClearModalOpen(true)}
                  >
                    Clear Conversation
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Center: Chat Thread & Suggested Prompts */}
          <Card className="flex flex-col justify-between xl:col-span-2">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                  {activeThread?.title ?? 'Explainable Business Assistant'}
                </CardTitle>
                <CardDescription>
                  Verified period: {previewContext.calculationPeriod}
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Suggested Questions */}
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Suggested Business Questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void submitQuestion(q)}
                      className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[var(--bi-brand-primary)] hover:bg-blue-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message History */}
              <div className="min-h-[320px] max-h-[500px] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
                {!activeThread || activeThread.messages.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center text-center text-slate-500">
                    <Sparkles className="h-7 w-7 text-slate-400" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      Ask a question grounded in your verified metrics
                    </p>
                    <p className="mt-1 max-w-md text-xs">
                      Select any suggested prompt above or type your own question below. All figures come strictly from calculated metrics before reaching the LLM.
                    </p>
                  </div>
                ) : (
                  activeThread.messages.map((msg, msgIdx) => {
                    const retryQuestion =
                      msg.role === 'error'
                        ? activeThread.messages
                            .slice(0, msgIdx)
                            .reverse()
                            .find((m) => m.role === 'user')?.content
                        : undefined;
                    return msg.role === 'user' ? (
                      <div
                        key={msg.id}
                        className="ml-auto max-w-[85%] rounded-xl bg-[var(--bi-brand-primary)] px-4 py-2.5 text-sm text-white shadow-xs"
                      >
                        {msg.content}
                      </div>
                    ) : msg.role === 'error' ? (
                      <div key={msg.id} className="space-y-2.5">
                        {msg.deterministicLookup && (
                          <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                                <Calculator className="h-4 w-4 text-[var(--bi-brand-primary)]" />
                                {t.aiPanel.lookupTitle}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  toggleMessageSpeech(
                                    msg.id,
                                    buildSpokenLookupText(msg.deterministicLookup!)
                                  )
                                }
                                aria-label={
                                  speakingMessageId === msg.id ? 'Stop voice answer' : 'Play voice answer'
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                {speakingMessageId === msg.id ? (
                                  <>
                                    <Square className="h-3.5 w-3.5 text-[var(--bi-brand-primary)]" />
                                    Stop Voice
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-3.5 w-3.5" />
                                    Listen
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-700">
                              {msg.deterministicLookup.summary}
                            </p>
                            {msg.deterministicLookup.entries.length > 0 && (
                              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                                {msg.deterministicLookup.entries.map((entry) => (
                                  <div
                                    key={`${entry.label}-${entry.value}`}
                                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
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

                        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold">
                            <ShieldAlert className="h-4 w-4 shrink-0" />
                            AI Service Unavailable ({msg.errorCode ?? 'UNCONFIGURED'})
                          </p>
                          <p className="leading-relaxed">{msg.content}</p>
                          {msg.errorCode === 'AUTH_REQUIRED_FOR_AI' && (
                            <div className="mt-2">
                              <Link
                                to="/login"
                                className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 px-2.5 py-1 text-xs font-semibold hover:bg-amber-500/10"
                              >
                                <LogIn className="h-3.5 w-3.5" />
                                {t.aiPanel.signInAction}
                              </Link>
                            </div>
                          )}
                          {retryQuestion &&
                            (msg.errorCode === 'GEMINI_HIGH_DEMAND' ||
                              msg.errorCode === 'GEMINI_RATE_LIMIT' ||
                              msg.errorCode === 'RATE_LIMITED' ||
                              msg.errorCode === 'LLM_SERVICE_ERROR') && (
                              <div className="mt-2">
                                <button
                                  type="button"
                                  disabled={isSending}
                                  onClick={() => void submitQuestion(retryQuestion)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-400/40 bg-white/70 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-white disabled:opacity-50"
                                >
                                  Retry Question
                                </button>
                              </div>
                            )}
                        </div>
                      </div>
                    ) : msg.explainability ? (
                      <ExplainabilityCard
                        key={msg.id}
                        payload={msg.explainability}
                        onSelectClarification={(q) => void submitQuestion(q)}
                        isSpeaking={speakingMessageId === msg.id}
                        onToggleSpeak={() =>
                          toggleMessageSpeech(msg.id, buildSpokenAiText(msg.explainability!))
                        }
                      />
                    ) : (
                      <div
                        key={msg.id}
                        className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-800"
                      >
                        <p>{msg.content}</p>
                        <button
                          type="button"
                          onClick={() => toggleMessageSpeech(msg.id, msg.content)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          {speakingMessageId === msg.id ? (
                            <>
                              <Square className="h-3.5 w-3.5 text-[var(--bi-brand-primary)]" />
                              Stop Voice
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              Listen
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })
                )}

                {isSending && (
                  <LoadingIndicator
                    title="Analyzing your data with Google Gemini..."
                    description="Waiting for grounded explainability response (automatically retrying if Google servers are busy)."
                  />
                )}
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-2">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      aria-label="Ask the AI Business Assistant"
                      placeholder="Ask about revenue, EBITDA, margins, risks, or What-If scenarios..."
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant={isListening ? 'danger' : 'outline'}
                    onClick={toggleListening}
                    disabled={isSending}
                    aria-label={isListening ? 'Stop voice input' : 'Start voice microphone'}
                    title={isListening ? 'Stop listening' : 'Speak your question'}
                    leftIcon={
                      isListening ? (
                        <MicOff className="h-4 w-4 animate-pulse" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )
                    }
                  >
                    {isListening ? 'Listening...' : 'Mic'}
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={isSending}
                    disabled={!prompt.trim()}
                    leftIcon={<Send className="h-4 w-4" />}
                  >
                    Ask
                  </Button>
                </div>
                {micError && (
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    {micError}
                  </p>
                )}
                {voiceError && (
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    {voiceError}
                  </p>
                )}
              </form>
            </CardContent>
          </Card>

          {/* Right: Pre-Computed Context Inspector */}
          <Card className="xl:col-span-1">
            <CardHeader>
              <div>
                <CardTitle className="text-sm">Pre-Computed Context</CardTitle>
                <CardDescription className="text-xs">
                  Exact metrics attached to every query (zero model math invention)
                </CardDescription>
              </div>
              <PopOutButton
                iconOnly
                onClick={() => setPopOutContextOpen(true)}
                ariaLabel="Pop out Pre-Computed Context"
              />
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {previewContext.computedMetrics.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="truncate pr-2 text-slate-700">{m.name}</span>
                    <span className="shrink-0 font-mono font-semibold text-slate-900">
                      {m.value}
                    </span>
                  </div>
                ))}
              </div>

              {previewContext.hypotheticalSimulation && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-900">
                  <p className="font-semibold">
                    Auto What-If Attached: {previewContext.hypotheticalSimulation.assumptionDescription}
                  </p>
                  <p className="mt-1">
                    Hyp. Revenue: {previewContext.hypotheticalSimulation.projectedRevenue}
                  </p>
                </div>
              )}

              {previewContext.missingMetrics.length > 0 && (
                <p className="text-[11px] text-amber-800">
                  {previewContext.missingMetrics.length} metric(s) marked insufficient so the LLM never fabricates them.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Clear Conversation Confirmation Modal */}
      <Modal
        isOpen={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title="Clear Conversation?"
        description={`Delete "${activeThread?.title ?? 'this conversation'}" and all its messages?`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setClearModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => void handleConfirmClearConversation()}
            >
              Clear Conversation
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Your uploaded business datasets and calculated metrics are unaffected.
        </p>
      </Modal>

      <FeaturePopOutModal
        isOpen={popOutContextOpen}
        onClose={() => setPopOutContextOpen(false)}
        title="Pre-Computed AI Grounding Context"
        description={`Verified period: ${previewContext.calculationPeriod}`}
        popoutPath="/ai-assistant"
      >
        <div className="grid gap-2.5 sm:grid-cols-2">
          {previewContext.computedMetrics.map((m) => (
            <div
              key={`pop-${m.id}`}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <span className="truncate pr-2 font-medium text-slate-700">{m.name}</span>
              <span className="shrink-0 font-mono font-semibold text-slate-900">{m.value}</span>
            </div>
          ))}
        </div>
      </FeaturePopOutModal>
    </div>
  );
}
