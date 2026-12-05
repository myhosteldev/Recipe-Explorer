import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import type { Recipe } from '../types';
import {
  STUDIO_VOICES,
  formatCountdown,
  getPreferredBrowserVoices,
  getSavedVoiceId,
  getStepTiming,
  saveVoiceId,
  speakRecipeText,
  stopAllRecipeSpeech,
} from '../utils/recipeBot';

interface TimedRecipeBotPlayerProps {
  recipe: Recipe;
  servings: number;
  scaledSteps: string[];
  activeStepIndex: number;
  onChangeActiveStep: (idx: number) => void;
  onStepCompleted?: (idx: number) => void;
  completedStepsCount?: number;
  onResetCompleted?: () => void;
  voiceId?: string;
  onChangeVoiceId?: (voiceId: string) => void;
  externalStartTrigger?: number;
}

type BotRunState = 'idle' | 'speaking' | 'waiting' | 'paused' | 'finished';

export function TimedRecipeBotPlayer({
  recipe,
  servings,
  scaledSteps,
  activeStepIndex,
  onChangeActiveStep,
  onStepCompleted,
  completedStepsCount,
  onResetCompleted,
  voiceId: controlledVoiceId,
  onChangeVoiceId,
  externalStartTrigger,
}: TimedRecipeBotPlayerProps) {
  const [runState, setRunState] = useState<BotRunState>('idle');
  const [pacingMode, setPacingMode] = useState<'kitchen' | 'preview'>('kitchen');
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [stepTotalSeconds, setStepTotalSeconds] = useState<number>(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [internalVoiceId, setInternalVoiceId] = useState<string>(() => getSavedVoiceId());
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isTestingVoice, setIsTestingVoice] = useState<boolean>(false);

  const activeVoiceId = controlledVoiceId ?? internalVoiceId;

  const runStateRef = useRef(runState);
  runStateRef.current = runState;
  const pacingModeRef = useRef(pacingMode);
  pacingModeRef.current = pacingMode;
  const speechRateRef = useRef(speechRate);
  speechRateRef.current = speechRate;
  const voiceIdRef = useRef(activeVoiceId);
  voiceIdRef.current = activeVoiceId;
  const stepsRef = useRef(scaledSteps);
  stepsRef.current = scaledSteps;
  const stepIndexRef = useRef(activeStepIndex);
  stepIndexRef.current = activeStepIndex;

  // Load ranked device voices as additional options to try
  useEffect(() => {
    const loadVoices = () => {
      setBrowserVoices(getPreferredBrowserVoices());
    };
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      };
    }
    return undefined;
  }, []);

  const handleSelectVoice = (nextId: string) => {
    stopAllRecipeSpeech();
    setIsTestingVoice(false);
    saveVoiceId(nextId);
    if (onChangeVoiceId) {
      onChangeVoiceId(nextId);
    } else {
      setInternalVoiceId(nextId);
    }
    // If actively speaking a step, replay that step immediately with the newly selected voice
    if (runStateRef.current === 'speaking') {
      voiceIdRef.current = nextId;
      void runStep(stepIndexRef.current);
    }
  };

  const handleTestVoice = () => {
    if (isTestingVoice) {
      stopAllRecipeSpeech();
      setIsTestingVoice(false);
      return;
    }
    // Pause active session cleanly if user tests a voice mid-cook
    if (runStateRef.current === 'speaking') {
      setRunState('paused');
    }
    setIsTestingVoice(true);
    setVoiceError(null);
    const sampleLine = `Namaskaram! I am ready to guide you step by step through ${recipe.name}. Press Start whenever your stove is ready.`;
    void speakRecipeText({
      text: sampleLine,
      voiceId: voiceIdRef.current,
      rate: speechRateRef.current,
      onStart: () => setIsTestingVoice(true),
      onEnd: () => setIsTestingVoice(false),
      onError: () => setIsTestingVoice(false),
    });
  };

  // Compute duration for any given step index
  const computeSecondsForStep = (idx: number): number => {
    const stepText = stepsRef.current[idx] ?? '';
    if (pacingModeRef.current === 'preview') {
      return 10;
    }
    return getStepTiming(stepText).seconds;
  };

  // Stop cleanly when recipe changes or unmounts
  useEffect(() => {
    stopAllRecipeSpeech();
    setRunState('idle');
    setIsTestingVoice(false);
    setSecondsLeft(0);
    setStepTotalSeconds(0);
    setVoiceError(null);
    return () => {
      stopAllRecipeSpeech();
    };
  }, [recipe.id]);

  // Speak a single step, then start its timed wait countdown before advancing
  const runStep = async (idx: number) => {
    const steps = stepsRef.current;
    if (idx < 0 || idx >= steps.length) {
      stopAllRecipeSpeech();
      setRunState('finished');
      setSecondsLeft(0);
      return;
    }

    onChangeActiveStep(idx);
    stepIndexRef.current = idx;
    setVoiceError(null);
    setIsTestingVoice(false);

    const stepText = steps[idx];
    const timing = getStepTiming(stepText);
    const waitDuration = computeSecondsForStep(idx);
    const isLast = idx === steps.length - 1;

    setStepTotalSeconds(waitDuration);
    setSecondsLeft(waitDuration);
    setRunState('speaking');

    const leadIn = idx === 0 ? 'First, ' : isLast ? 'Finally, ' : 'Next, ';
    const timeNote = isLast
      ? 'Your dish is ready to serve.'
      : pacingModeRef.current === 'preview'
        ? 'Next in 10 seconds.'
        : timing.isLongSoak
          ? `This needs ${timing.label.toLowerCase()}. Press Next when ready.`
          : `Waiting ${timing.label}.`;

    const spokenLine = `${leadIn}${stepText} ${timeNote}`;

    const ok = await speakRecipeText({
      text: spokenLine,
      voiceId: voiceIdRef.current,
      rate: speechRateRef.current,
      onStart: () => {
        if (runStateRef.current !== 'paused' && runStateRef.current !== 'idle') {
          setRunState('speaking');
        }
      },
      onEnd: () => {
        if (runStateRef.current === 'idle' || runStateRef.current === 'paused') {
          return;
        }
        if (isLast) {
          onStepCompleted?.(idx);
          setRunState('finished');
          setSecondsLeft(0);
        } else {
          setRunState('waiting');
        }
      },
      onError: () => {
        if (runStateRef.current === 'speaking') {
          if (isLast) {
            setRunState('finished');
          } else {
            setRunState('waiting');
          }
        }
      },
    });

    if (!ok && runStateRef.current === 'speaking') {
      setVoiceError('Audio playback could not start; step countdown timer is still running.');
      if (isLast) {
        setRunState('finished');
      } else {
        setRunState('waiting');
      }
    }
  };

  // External start trigger (e.g., if user types "Start" in the bot console)
  useEffect(() => {
    if (externalStartTrigger && externalStartTrigger > 0) {
      onResetCompleted?.();
      void runStep(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalStartTrigger]);

  // Countdown tick while waiting on the current step's cooking time
  useEffect(() => {
    if (runState !== 'waiting') return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          const currentIdx = stepIndexRef.current;
          onStepCompleted?.(currentIdx);
          const nextIdx = currentIdx + 1;
          if (nextIdx < stepsRef.current.length) {
            window.setTimeout(() => {
              void runStep(nextIdx);
            }, 150);
          } else {
            setRunState('finished');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runState]);

  const allStepsMarkedDone =
    completedStepsCount !== undefined &&
    scaledSteps.length > 0 &&
    completedStepsCount >= scaledSteps.length;

  const handleStart = () => {
    if (runState === 'finished' || allStepsMarkedDone) {
      onResetCompleted?.();
      void runStep(0);
      return;
    }
    void runStep(activeStepIndex);
  };

  const handlePause = () => {
    stopAllRecipeSpeech();
    setIsTestingVoice(false);
    setRunState('paused');
  };

  const handleResume = () => {
    if (secondsLeft > 0) {
      setRunState('waiting');
    } else {
      void runStep(activeStepIndex);
    }
  };

  const handleStop = () => {
    stopAllRecipeSpeech();
    setIsTestingVoice(false);
    setRunState('idle');
    setSecondsLeft(0);
    setStepTotalSeconds(0);
  };

  const handleNextNow = () => {
    stopAllRecipeSpeech();
    setIsTestingVoice(false);
    onStepCompleted?.(activeStepIndex);
    const nextIdx = activeStepIndex + 1;
    if (nextIdx < scaledSteps.length) {
      void runStep(nextIdx);
    } else {
      setRunState('finished');
      setSecondsLeft(0);
    }
  };

  const handlePrevNow = () => {
    stopAllRecipeSpeech();
    setIsTestingVoice(false);
    const prevIdx = Math.max(0, activeStepIndex - 1);
    void runStep(prevIdx);
  };

  const adjustTime = (deltaSeconds: number) => {
    setSecondsLeft((prev) => {
      const next = Math.max(5, prev + deltaSeconds);
      setStepTotalSeconds((tot) => Math.max(tot, next));
      return next;
    });
  };

  const currentTiming = getStepTiming(scaledSteps[activeStepIndex] ?? '');
  const progressPct =
    stepTotalSeconds > 0
      ? Math.min(100, Math.round(((stepTotalSeconds - secondsLeft) / stepTotalSeconds) * 100))
      : 0;

  return (
    <div className="bg-[#1C1510] text-white rounded-2xl p-6 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#D5C9BE] font-medium">
            Timed Recipe Bot · Speaks One Step Per Cooking Timer
          </p>
          <h2 className="font-display text-xl font-semibold text-white mt-0.5 flex items-center gap-2.5">
            <span>
              Step {activeStepIndex + 1} of {scaledSteps.length}
            </span>
            <span className="font-mono tabular-nums text-xs font-medium text-[#FBD38D]">
              · {pacingMode === 'preview' ? '10 sec' : currentTiming.label}
            </span>
          </h2>
        </div>

        {/* Pacing Mode & Voice Speed Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center bg-white/10 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setPacingMode('kitchen')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                pacingMode === 'kitchen'
                  ? 'bg-[#C84B14] text-white font-semibold'
                  : 'text-[#E5DDD5] hover:text-white'
              }`}
            >
              Kitchen Time
            </button>
            <button
              type="button"
              onClick={() => setPacingMode('preview')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                pacingMode === 'preview'
                  ? 'bg-[#C84B14] text-white font-semibold'
                  : 'text-[#E5DDD5] hover:text-white'
              }`}
            >
              Quick (10s)
            </button>
          </div>

          <div className="inline-flex items-center bg-white/10 rounded-lg p-0.5">
            {[
              { label: '0.85x', val: 0.85 },
              { label: '1x', val: 1.0 },
              { label: '1.15x', val: 1.15 },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setSpeechRate(s.val)}
                className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                  speechRate === s.val
                    ? 'bg-white text-[#1C1510] font-semibold'
                    : 'text-[#E5DDD5] hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Voice Selector & Try Voice Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white/6 border border-white/10 rounded-xl px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Headphones className="w-4 h-4 text-[#FBD38D] shrink-0" />
          <span className="text-xs text-[#D5C9BE] font-medium shrink-0">Voice:</span>
          <select
            aria-label="Choose recipe bot voice"
            value={activeVoiceId}
            onChange={(e) => handleSelectVoice(e.target.value)}
            className="min-w-0 flex-1 max-w-[300px] bg-[#2B221B] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white focus:outline-none focus:border-[#C84B14] cursor-pointer"
          >
            <optgroup label="Natural Studio Voices (Recommended)">
              {STUDIO_VOICES.map((sv) => (
                <option key={sv.id} value={sv.id}>
                  {sv.label} — {sv.accent}
                </option>
              ))}
            </optgroup>
            {browserVoices.length > 0 && (
              <optgroup label="Device Voices (More Accents & Male/Female)">
                {browserVoices.map((bv, idx) => (
                  <option key={`browser:${bv.voiceURI}:${idx}`} value={`browser:${bv.voiceURI}`}>
                    {bv.name} ({bv.lang})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        <button
          type="button"
          onClick={handleTestVoice}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/22 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
        >
          {isTestingVoice ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FBD38D]" />
              <span>Stop Preview</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#FBD38D]" />
              <span>Try Voice</span>
            </>
          )}
        </button>
      </div>

      {/* Current Step Text */}
      <div className="bg-white/8 border border-white/12 rounded-xl p-4 space-y-3">
        <p className="text-base text-[#FAF6F2] leading-relaxed">
          {scaledSteps[activeStepIndex]}
        </p>

        {/* Live Status & Step Countdown Progress */}
        {runState === 'idle' && (
          <p className="text-xs text-[#D5C9BE]">
            Pick any voice above and click <strong className="text-white">Try Voice</strong> to
            preview, then press <strong className="text-white">Start</strong>. The bot will speak
            Step {activeStepIndex + 1}, wait for its cooking time (
            {pacingMode === 'preview' ? '10 sec' : currentTiming.label}), and then automatically
            speak the next step.
          </p>
        )}

        {runState === 'speaking' && (
          <div className="flex items-center gap-2 text-xs text-[#FBD38D] font-medium">
            <Volume2 className="w-4 h-4 shrink-0" />
            <span>Speaking Step {activeStepIndex + 1} aloud…</span>
          </div>
        )}

        {(runState === 'waiting' || runState === 'paused') && (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#FBD38D] font-medium">
                <Clock className="w-3.5 h-3.5" />
                {runState === 'paused' ? (
                  <span>Paused · {formatCountdown(secondsLeft)} remaining</span>
                ) : (
                  <span>
                    Cooking timer:{' '}
                    <strong className="font-mono tabular-nums">
                      {formatCountdown(secondsLeft)}
                    </strong>{' '}
                    until Step {activeStepIndex + 2}
                  </span>
                )}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustTime(-30)}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 font-mono text-[11px] cursor-pointer"
                >
                  -30s
                </button>
                <button
                  type="button"
                  onClick={() => adjustTime(60)}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 font-mono text-[11px] cursor-pointer"
                >
                  +1m
                </button>
              </div>
            </div>

            <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C84B14] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {runState === 'finished' && (
          <div className="flex items-center gap-2 text-xs text-[#68D391] font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              All {scaledSteps.length} steps complete for {recipe.name} ({servings}{' '}
              {servings === 1 ? 'person' : 'persons'}). Ready to serve!
            </span>
          </div>
        )}
      </div>

      {voiceError && (
        <p className="text-xs text-[#FBD38D] bg-white/10 rounded-lg px-3 py-2">{voiceError}</p>
      )}

      {/* Primary Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {runState === 'idle' || runState === 'finished' ? (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-[#C84B14] hover:bg-[#AD3E0E] text-white rounded-lg transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{runState === 'finished' || allStepsMarkedDone ? 'Start Again' : 'Start'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                aria-label="Previous step"
                onClick={handlePrevNow}
                disabled={activeStepIndex === 0}
                className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              {runState === 'paused' ? (
                <button
                  type="button"
                  onClick={handleResume}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C84B14] hover:bg-[#AD3E0E] text-white rounded-lg transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePause}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C84B14] hover:bg-[#AD3E0E] text-white rounded-lg transition-colors cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </button>
              )}

              <button
                type="button"
                title="Repeat current step"
                onClick={() => void runStep(activeStepIndex)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Repeat</span>
              </button>

              {activeStepIndex < scaledSteps.length - 1 && (
                <button
                  type="button"
                  onClick={handleNextNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
                >
                  <span>Next Step Now</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                title="Stop bot"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#D5C9BE] hover:text-white rounded-lg bg-white/5 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
