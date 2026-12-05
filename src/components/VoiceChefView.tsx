import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Minus,
  Pause,
  Plus,
  Send,
  Volume2,
} from 'lucide-react';
import type { Recipe } from '../types';
import { ALL_RECIPES } from '../data/recipes';
import { getScaledSteps } from '../utils/scaling';
import {
  getSavedVoiceId,
  getStepTiming,
  processBotCommand,
  speakRecipeText,
  stopAllRecipeSpeech,
} from '../utils/recipeBot';
import { TimedRecipeBotPlayer } from './TimedRecipeBotPlayer';

interface VoiceChefViewProps {
  selectedRecipe: Recipe;
  servings: number;
  ownedPantryIds: Set<string>;
  onSelectRecipe: (recipe: Recipe) => void;
  onChangeServings: (servings: number) => void;
  onOpenRecipeDetail: (recipe: Recipe, servings: number) => void;
}

interface BotMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  spokenText?: string;
}

const QUICK_COMMANDS = [
  'Start',
  'Next step',
  'Repeat',
  'Read ingredients',
  'What is missing?',
  'Nutrition',
  'Cook for 6 persons',
];

export function VoiceChefView({
  selectedRecipe,
  servings,
  ownedPantryIds,
  onSelectRecipe,
  onChangeServings,
  onOpenRecipeDetail,
}: VoiceChefViewProps) {
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(() => getSavedVoiceId());
  const [activeStep, setActiveStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [externalStartTrigger, setExternalStartTrigger] = useState(0);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const [messages, setMessages] = useState<BotMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: `Namaskaram! Pick a voice and click Try Voice to preview, then press Start whenever you are ready to cook ${selectedRecipe.name} for ${servings} ${servings === 1 ? 'person' : 'persons'}. I will speak Step 1, wait for its cooking timer, and then speak each next step right on time. You can also ask me for ingredients, missing items, nutrition, or type "Cook for 6 persons" to scale quantities.`,
    },
  ]);
  const [input, setInput] = useState('');

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const selectedVoiceRef = useRef(selectedVoiceId);
  selectedVoiceRef.current = selectedVoiceId;

  const scaledSteps = useMemo(
    () => getScaledSteps(selectedRecipe, servings),
    [selectedRecipe, servings]
  );

  useEffect(() => {
    return () => {
      stopAllRecipeSpeech();
    };
  }, []);

  useEffect(() => {
    setActiveStep(0);
    setCompletedSteps(new Set());
    setSpeakingMsgId(null);
  }, [selectedRecipe.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const speakMessage = (id: string, textToSpeak: string) => {
    if (speakingMsgId === id) {
      stopAllRecipeSpeech();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(id);
    void speakRecipeText({
      text: textToSpeak,
      voiceId: selectedVoiceRef.current,
      rate: 1.0,
      onStart: () => setSpeakingMsgId(id),
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null),
    });
  };

  const handleRunCommand = (commandText?: string) => {
    const text = (commandText ?? input).trim();
    if (!text) return;

    setInput('');
    const userMsg: BotMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };

    const result = processBotCommand({
      input: text,
      recipe: selectedRecipe,
      servings,
      activeStep,
      ownedPantryIds,
    });

    if (result.switchRecipe) {
      onSelectRecipe(result.switchRecipe);
    }
    if (typeof result.newServings === 'number') {
      onChangeServings(result.newServings);
    }
    if (typeof result.jumpToStep === 'number') {
      setActiveStep(result.jumpToStep);
    }
    if (result.startGuidedSession) {
      setExternalStartTrigger((n) => n + 1);
    }

    const botMsgId = `b-${Date.now() + 1}`;
    const botMsg: BotMessage = {
      id: botMsgId,
      role: 'bot',
      text: result.reply,
      spokenText: result.spokenText ?? result.reply,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  return (
    <div className="space-y-6">
      {/* Recipe Bot Header */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#C84B14] text-white flex items-center justify-center shrink-0">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1510]">
              Recipe Bot · Timed Step-by-Step Guide
            </h1>
            <p className="text-sm text-[#63584F] mt-0.5">
              Press Start to begin cooking — the bot calculates quantities per person and speaks
              each step according to its cooking timer, never all at once.
            </p>
          </div>
        </div>

      </div>

      {/* Main Split: Left Timed Start Bot & Step Schedule, Right Command Bot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 space-y-5">
          {/* Dish & Person Selector */}
          <div className="bg-white border border-[#E5E2DC] rounded-2xl p-5 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#63584F] mb-1">
                Active Dish (60 Fixed Recipes)
              </label>
              <select
                value={selectedRecipe.id}
                onChange={(e) => {
                  const found = ALL_RECIPES.find((r) => r.id === e.target.value);
                  if (found) onSelectRecipe(found);
                }}
                className="w-full px-3 py-2.5 text-sm font-medium bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14]"
              >
                <optgroup label="Andhra Recipes (30)">
                  {ALL_RECIPES.filter((r) => r.region === 'Andhra').map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.number}. {r.name} {r.subtitle ? `(${r.subtitle})` : ''}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Telangana Recipes (30)">
                  {ALL_RECIPES.filter((r) => r.region === 'Telangana').map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.number}. {r.name} {r.subtitle ? `(${r.subtitle})` : ''}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#63584F] font-medium">Cooking for:</span>
                <div className="inline-flex items-center gap-1 bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg p-1">
                  <button
                    type="button"
                    aria-label="Decrease persons"
                    onClick={() => onChangeServings(Math.max(1, servings - 1))}
                    className="w-6 h-6 rounded hover:bg-[#E5E2DC] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-mono tabular-nums font-semibold px-2 text-[#1C1510]">
                    {servings} {servings === 1 ? 'person' : 'persons'}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase persons"
                    onClick={() => onChangeServings(Math.min(24, servings + 1))}
                    className="w-6 h-6 rounded hover:bg-[#E5E2DC] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenRecipeDetail(selectedRecipe, servings)}
                className="text-xs font-semibold text-[#C84B14] hover:underline cursor-pointer"
              >
                Open Nutrition &amp; Buy
              </button>
            </div>
          </div>

          {/* Timed Step-by-Step Start Bot */}
          <TimedRecipeBotPlayer
            recipe={selectedRecipe}
            servings={servings}
            scaledSteps={scaledSteps}
            activeStepIndex={activeStep}
            onChangeActiveStep={setActiveStep}
            onStepCompleted={(idx) =>
              setCompletedSteps((prev) => new Set(prev).add(idx))
            }
            completedStepsCount={completedSteps.size}
            onResetCompleted={() => setCompletedSteps(new Set())}
            voiceId={selectedVoiceId}
            onChangeVoiceId={setSelectedVoiceId}
            externalStartTrigger={externalStartTrigger}
          />

          {/* Timed Steps Overview */}
          <div className="bg-white border border-[#E5E2DC] rounded-2xl p-5 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E2DC]">
              <h2 className="font-display text-base font-semibold text-[#1C1510]">
                Step Schedule ({scaledSteps.length} steps)
              </h2>
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono tabular-nums text-[#63584F]">
                  {completedSteps.size}/{scaledSteps.length} done
                </span>
                {completedSteps.size > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompletedSteps(new Set());
                      setActiveStep(0);
                    }}
                    className="font-semibold text-[#C84B14] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
              {scaledSteps.map((step, idx) => {
                const isCurrent = idx === activeStep;
                const isDone = completedSteps.has(idx);
                const timing = getStepTiming(step);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`w-full text-left p-3 rounded-lg border text-xs leading-relaxed flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#FAFAF9] border-[#C84B14] text-[#1C1510]'
                        : 'bg-white border-[#F3F2EE] text-[#63584F] hover:border-[#E5E2DC] hover:text-[#1C1510]'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {isDone ? (
                        <span className="w-4 h-4 rounded-full bg-[#2E5E36] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      ) : (
                        <span className="font-mono tabular-nums font-semibold text-[#C84B14] shrink-0">
                          {idx + 1}.
                        </span>
                      )}
                      <span className={isDone ? 'line-through text-[#8A7E74]' : ''}>{step}</span>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-[#63584F] whitespace-nowrap shrink-0">
                      {timing.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Interactive Zero-Token Recipe Command Bot */}
        <section className="lg:col-span-6 bg-white border border-[#E5E2DC] rounded-2xl flex flex-col h-[690px] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E2DC]">
            <h2 className="font-display text-lg font-semibold text-[#1C1510]">
              Quick Command Bot
            </h2>
            <p className="text-xs text-[#63584F]">
              Ask for scaled ingredients, missing items, nutrition, or switch dishes anytime
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAFAF9]">
            {messages.map((msg) => {
              const isBot = msg.role === 'bot';
              const isSpeakingThis = speakingMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex ${isBot ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                      isBot
                        ? 'bg-white border border-[#E5E2DC] text-[#1C1510]'
                        : 'bg-[#1C1510] text-white'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>

                    {isBot && (
                      <div className="pt-1 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakMessage(msg.id, msg.spokenText || msg.text)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C84B14] hover:text-[#AD3E0E] cursor-pointer"
                        >
                          {isSpeakingThis ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Stop audio</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Speak</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          <div className="p-4 border-t border-[#E5E2DC] bg-white space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleRunCommand(cmd)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#F3F2EE] hover:bg-[#E5E2DC] text-[#1C1510] rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRunCommand();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='Type "Start", "Cook for 6 persons", "Read ingredients", "Nutrition"...'
                className="flex-1 px-4 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl text-[#1C1510] placeholder:text-[#8A7E74] focus:outline-none focus:border-[#C84B14] focus:bg-white"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] disabled:opacity-40 rounded-xl transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
