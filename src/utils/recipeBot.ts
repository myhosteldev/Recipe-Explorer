import type { Recipe } from '../types';
import { ALL_RECIPES } from '../data/recipes';
import { PANTRY_MAP } from '../data/pantry';
import {
  calculatePackCount,
  formatINR,
  getMealKitPrice,
  getScaledIngredientDisplay,
  getScaledSteps,
  scaleNutrition,
} from './scaling';

export interface StepTiming {
  seconds: number;
  label: string;
  isLongSoak?: boolean;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getStepTiming(stepText: string): StepTiming {
  const text = stepText.toLowerCase();

  // Long soaking / overnight fermentation steps: show actual soak label, wait 2 min before prompt/next (user can click Next Step Now anytime)
  if (text.includes('overnight')) {
    return { seconds: 120, label: 'Overnight soak', isLongSoak: true };
  }
  const hourRange = text.match(/(\d+)\s*[–-]\s*(\d+)\s*hours?/);
  if (hourRange) {
    return {
      seconds: 120,
      label: `Soak ${hourRange[1]}–${hourRange[2]} hrs`,
      isLongSoak: true,
    };
  }
  const singleHour = text.match(/(\d+)\s*hours?/);
  if (singleHour) {
    return {
      seconds: 120,
      label: `Soak ${singleHour[1]} hr${singleHour[1] === '1' ? '' : 's'}`,
      isLongSoak: true,
    };
  }

  // Explicit minute ranges like "2–3 minutes" or "20–30 minutes"
  const minRange = text.match(/(\d+)\s*[–-]\s*(\d+)\s*minutes?/);
  if (minRange) {
    const mins = parseInt(minRange[1], 10);
    return { seconds: mins * 60, label: `${minRange[1]}–${minRange[2]} min` };
  }

  // Explicit single minute count like "15 minutes", "5 minutes", "2 minutes"
  const singleMin = text.match(/(\d+)\s*minutes?/);
  if (singleMin) {
    const mins = parseInt(singleMin[1], 10);
    return { seconds: mins * 60, label: `${mins} min` };
  }

  if (text.includes('for a minute')) {
    return { seconds: 60, label: '1 min' };
  }

  // Action-based realistic kitchen step durations
  if (text.includes('pressure-cook') || text.includes('pressure cooker') || text.includes('until tender') || text.includes('fully cooked')) {
    return { seconds: 300, label: '5 min' };
  }
  if (text.includes('deep-fry') || text.includes('fry until') || text.includes('cook until') || text.includes('simmer until') || text.includes('thickens')) {
    return { seconds: 240, label: '4 min' };
  }
  if (text.includes('boil') || text.includes('evaporates')) {
    return { seconds: 300, label: '5 min' };
  }
  if (text.includes('sauté') || text.includes('dry-roast') || text.includes('roast') || text.includes('knead') || text.includes('stuff') || text.includes('flatten') || text.includes('shape') || text.includes('roll')) {
    return { seconds: 120, label: '2 min' };
  }
  if (text.includes('grind') || text.includes('mash') || text.includes('peel') || text.includes('grate') || text.includes('chop') || text.includes('slice') || text.includes('wash') || text.includes('clean')) {
    return { seconds: 90, label: '1.5 min' };
  }
  if (text.includes('heat') || text.includes('tempering') || text.includes('drizzle') || text.includes('spread') || text.includes('flip')) {
    return { seconds: 60, label: '1 min' };
  }
  if (text.includes('cool') || text.includes('rest')) {
    return { seconds: 180, label: '3 min' };
  }
  if (text.includes('garnish') || text.includes('serve') || text.includes('pour') || text.includes('mix') || text.includes('add')) {
    return { seconds: 35, label: '35 sec' };
  }

  return { seconds: 60, label: '1 min' };
}

export interface BotActionResult {
  reply: string;
  spokenText?: string;
  switchRecipe?: Recipe;
  newServings?: number;
  jumpToStep?: number;
  startGuidedSession?: boolean;
}

function findMatchingRecipes(query: string): Recipe[] {
  const q = query.toLowerCase();
  // Exact or substring dish name match first
  const exactMatches = ALL_RECIPES.filter(
    (r) =>
      q.includes(r.name.toLowerCase()) ||
      (r.subtitle && q.includes(r.subtitle.toLowerCase()))
  );
  if (exactMatches.length > 0) return exactMatches;

  // Token overlap matching
  const words = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['how', 'make', 'cook', 'recipe', 'for', 'the', 'show', 'tell', 'give', 'with', 'andhra', 'telangana', 'persons', 'people', 'dish', 'dishes'].includes(w));

  if (words.length === 0) return [];

  return ALL_RECIPES.filter((r) => {
    const haystack = `${r.name} ${r.subtitle ?? ''} ${r.category} ${r.ingredients
      .map((i) => i.name)
      .join(' ')}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

export function processBotCommand(params: {
  input: string;
  recipe: Recipe;
  servings: number;
  activeStep: number;
  ownedPantryIds: Set<string>;
}): BotActionResult {
  const { input, recipe, servings, activeStep, ownedPantryIds } = params;
  const raw = input.trim();
  const q = raw.toLowerCase();

  // 1. Check if user wants to scale servings ("for 6 persons", "cook for 8", "change to 2 people")
  const servingMatch = q.match(
    /(?:for|to|scale\s+to|make\s+for|cook\s+for|serve|servings?)\s+(\d{1,2})(?:\s*(?:persons?|people|members?|servings?|p))?/i
  );
  const standaloneServingMatch = q.match(/^(\d{1,2})\s*(?:persons?|people|members?|servings?)$/i);
  const parsedCount = servingMatch
    ? parseInt(servingMatch[1], 10)
    : standaloneServingMatch
      ? parseInt(standaloneServingMatch[1], 10)
      : null;

  // Check if they also named a different recipe in the same sentence
  const matchedDishes = findMatchingRecipes(q);
  const switchedDish =
    matchedDishes.length === 1 && matchedDishes[0].id !== recipe.id
      ? matchedDishes[0]
      : undefined;

  const targetRecipe = switchedDish ?? recipe;
  const targetServings =
    parsedCount && parsedCount >= 1 && parsedCount <= 24 ? parsedCount : servings;
  const scaledSteps = getScaledSteps(targetRecipe, targetServings);

  // If user switched dish AND/OR changed servings
  if (switchedDish) {
    const firstStep = scaledSteps[0];
    const intro = `Switched to ${switchedDish.name} (${switchedDish.region} · ${switchedDish.category}) for ${targetServings} ${targetServings === 1 ? 'person' : 'persons'}. Total time is ${switchedDish.prepMinutes + switchedDish.cookMinutes} minutes. Step 1 of ${scaledSteps.length}: ${firstStep}`;
    return {
      reply: intro,
      spokenText: intro,
      switchRecipe: switchedDish,
      newServings: targetServings,
      jumpToStep: 0,
    };
  }

  if (parsedCount && parsedCount >= 1 && parsedCount <= 24) {
    const ingPreview = targetRecipe.ingredients
      .slice(0, 6)
      .map(
        (ing) =>
          `${ing.name} (${getScaledIngredientDisplay(
            ing.baseAmount,
            ing.unit,
            targetRecipe.baseServings,
            targetServings
          )})`
      )
      .join(', ');
    const kitPrice = getMealKitPrice(targetRecipe, targetServings);
    const reply = `Updated ${targetRecipe.name} to ${targetServings} ${targetServings === 1 ? 'person' : 'persons'}. Key scaled amounts: ${ingPreview}${targetRecipe.ingredients.length > 6 ? ', and more in the checklist' : ''}. Meal kit price for ${targetServings} is ${formatINR(kitPrice)}. Ready for Step ${activeStep + 1}?`;
    return {
      reply,
      spokenText: `Updated ${targetRecipe.name} for ${targetServings} ${targetServings === 1 ? 'person' : 'persons'}. Key ingredients: ${ingPreview}.`,
      newServings: targetServings,
    };
  }

  // 2. Step navigation commands
  const explicitStepMatch = q.match(/step\s*(\d{1,2})/i);
  if (explicitStepMatch) {
    const requested = parseInt(explicitStepMatch[1], 10) - 1;
    if (requested >= 0 && requested < scaledSteps.length) {
      const msg = `${requested + 1}. ${scaledSteps[requested]}`;
      return { reply: msg, spokenText: scaledSteps[requested], jumpToStep: requested };
    }
    return {
      reply: `${targetRecipe.name} has ${scaledSteps.length} instructions. Ask for any number from 1 to ${scaledSteps.length}.`,
    };
  }

  if (/^(start|begin|first step|read from start|start cooking)/.test(q)) {
    const msg = `Starting ${targetRecipe.name} for ${targetServings} ${targetServings === 1 ? 'person' : 'persons'}.\nFirst, ${scaledSteps[0]}`;
    return {
      reply: msg,
      spokenText: `First, ${scaledSteps[0]}`,
      jumpToStep: 0,
      startGuidedSession: true,
    };
  }

  if (/(^next$|next step|go next|continue|what'?s next)/.test(q)) {
    if (activeStep + 1 < scaledSteps.length) {
      const nextIdx = activeStep + 1;
      const prefix = nextIdx === scaledSteps.length - 1 ? 'Finally, ' : 'Next, ';
      const msg = `${prefix}${scaledSteps[nextIdx]}`;
      return { reply: msg, spokenText: msg, jumpToStep: nextIdx };
    }
    const doneMsg = `You have finished ${targetRecipe.name}. Your dish is ready to serve!`;
    return { reply: doneMsg, spokenText: doneMsg };
  }

  if (/(^prev|^previous|^back|previous step|go back)/.test(q)) {
    const prevIdx = Math.max(0, activeStep - 1);
    const msg = scaledSteps[prevIdx];
    return { reply: msg, spokenText: `Going back, ${msg}`, jumpToStep: prevIdx };
  }

  if (/(^repeat|again|say that again|current step|read step)/.test(q)) {
    const msg = scaledSteps[activeStep];
    return { reply: msg, spokenText: msg, jumpToStep: activeStep };
  }

  if (/(all steps|full recipe|every step|read all|list steps)/.test(q)) {
    const numbered = scaledSteps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    const reply = `${targetRecipe.name} (${targetServings} ${targetServings === 1 ? 'person' : 'persons'}):\n${numbered}`;
    const spoken =
      `${targetRecipe.name} for ${targetServings} ${targetServings === 1 ? 'person' : 'persons'}. ` +
      scaledSteps
        .map((s, i) =>
          i === 0 ? `First, ${s}` : i === scaledSteps.length - 1 ? `Finally, ${s}` : `Next, ${s}`
        )
        .join(' ');
    return { reply, spokenText: spoken };
  }

  // 3. Missing ingredients check
  if (/(missing|need to buy|don'?t have|buy|shopping)/.test(q)) {
    const missing = targetRecipe.ingredients
      .filter((ing) => !ownedPantryIds.has(ing.pantryId) && PANTRY_MAP[ing.pantryId])
      .map((ing) => {
        const pantry = PANTRY_MAP[ing.pantryId];
        const packs = calculatePackCount(
          ing.baseAmount,
          ing.unit,
          targetRecipe.baseServings,
          targetServings
        );
        return {
          name: ing.name,
          qty: getScaledIngredientDisplay(
            ing.baseAmount,
            ing.unit,
            targetRecipe.baseServings,
            targetServings
          ),
          cost: pantry.price * packs,
        };
      });

    if (missing.length === 0) {
      const msg = `Great news — all ${targetRecipe.ingredients.length} ingredients for ${targetRecipe.name} are checked off as available in your kitchen!`;
      return { reply: msg, spokenText: msg };
    }

    const totalCost = missing.reduce((s, m) => s + m.cost, 0);
    const lines = missing.map((m) => `• ${m.name} (${m.qty}) — ${formatINR(m.cost)}`).join('\n');
    const reply = `You are missing ${missing.length} ingredients for ${targetRecipe.name} (${targetServings} ${targetServings === 1 ? 'person' : 'persons'}), totaling ${formatINR(totalCost)}:\n${lines}\nOpen the recipe page to add missing items to cart or buy them directly.`;
    const spoken = `You are missing ${missing.length} ingredients for ${targetRecipe.name}: ${missing.map((m) => m.name).join(', ')}. Total estimated cost is ${totalCost} rupees.`;
    return { reply, spokenText: spoken };
  }

  // 4. Ingredients list
  if (/(ingredient|what do i need|items needed|list items)/.test(q)) {
    const lines = targetRecipe.ingredients.map(
      (ing) =>
        `• ${ing.name}: ${getScaledIngredientDisplay(
          ing.baseAmount,
          ing.unit,
          targetRecipe.baseServings,
          targetServings
        )}`
    );
    const reply = `Ingredients for ${targetRecipe.name} (${targetServings} ${targetServings === 1 ? 'person' : 'persons'}):\n${lines.join('\n')}`;
    const spoken = `Ingredients for ${targetRecipe.name}, serving ${targetServings} ${targetServings === 1 ? 'person' : 'persons'}: ${targetRecipe.ingredients
      .map(
        (ing) =>
          `${getScaledIngredientDisplay(
            ing.baseAmount,
            ing.unit,
            targetRecipe.baseServings,
            targetServings
          )} ${ing.name}`
      )
      .join(', ')}.`;
    return { reply, spokenText: spoken };
  }

  // 5. Nutrition & calories
  if (/(nutrition|calorie|kcal|protein|carb|fat|fiber|sodium|macro|healthy)/.test(q)) {
    const per = targetRecipe.nutrition;
    const tot = scaleNutrition(per, targetServings);
    const reply =
      `Nutrition for ${targetRecipe.name}:\n` +
      `• Per Person: ${per.calories} kcal · ${per.protein}g protein · ${per.carbs}g carbs · ${per.fat}g fat · ${per.fiber}g fiber · ${per.sodium}mg sodium.\n` +
      `• Total Batch (${targetServings} ${targetServings === 1 ? 'person' : 'persons'}): ${tot.calories} kcal · ${tot.protein}g protein · ${tot.carbs}g carbs · ${tot.fat}g fat.`;
    const spoken = `Per person, ${targetRecipe.name} has ${per.calories} calories, ${per.protein} grams of protein, ${per.carbs} grams of carbs, and ${per.fat} grams of fat. For ${targetServings} ${targetServings === 1 ? 'person' : 'persons'}, the full batch is ${tot.calories} calories.`;
    return { reply, spokenText: spoken };
  }

  // 6. Time & prep
  if (/(time|how long|minutes|duration|quick)/.test(q)) {
    const total = targetRecipe.prepMinutes + targetRecipe.cookMinutes;
    const msg = `${targetRecipe.name} takes about ${total} minutes total (${targetRecipe.prepMinutes} minutes prep and ${targetRecipe.cookMinutes} minutes cooking).`;
    return { reply: msg, spokenText: msg };
  }

  // 7. Spice & heat adjustment
  if (/(spice|spicy|kids|mild|hot|chilli)/.test(q)) {
    const msg = `${targetRecipe.name} is rated ${targetRecipe.spiceLevel} spice. To make it milder for kids, reduce the green and red chillies by half and finish with a spoon of warm ghee or serve alongside cool curd.`;
    return { reply: msg, spokenText: msg };
  }

  // 8. Meal kit & pricing
  if (/(kit|price|cost|order|deliver)/.test(q)) {
    const kitPrice = getMealKitPrice(targetRecipe, targetServings);
    const msg = `The pre-portioned ${targetRecipe.name} Meal Kit for ${targetServings} ${targetServings === 1 ? 'person' : 'persons'} costs ${formatINR(kitPrice)} (${formatINR(Math.round(kitPrice / targetServings))} per person), delivered fresh with exact spices and produce.`;
    return { reply: msg, spokenText: msg };
  }

  // 9. Category / Region recommendations from the 60 fixed recipes
  if (/(suggest|recommend|list|show|andhra|telangana|breakfast|rice|curry|chutney|snack|sweet|non-veg|veg)/.test(q)) {
    let pool = ALL_RECIPES;
    if (q.includes('andhra')) pool = pool.filter((r) => r.region === 'Andhra');
    if (q.includes('telangana')) pool = pool.filter((r) => r.region === 'Telangana');
    if (q.includes('non-veg') || q.includes('chicken') || q.includes('mutton')) {
      pool = pool.filter((r) => r.dietary === 'Non-Veg');
    } else if (q.includes('veg')) {
      pool = pool.filter((r) => r.dietary === 'Veg');
    }
    if (q.includes('rice')) pool = pool.filter((r) => r.category === 'Rice Varieties');
    if (q.includes('breakfast') || q.includes('tiffin')) pool = pool.filter((r) => r.category === 'Breakfast & Tiffins');
    if (q.includes('curries') || q.includes('curry')) pool = pool.filter((r) => r.category === 'Curries & Vegetables');
    if (q.includes('chutney') || q.includes('pickle') || q.includes('pachadi')) pool = pool.filter((r) => r.category === 'Chutneys & Pickles');
    if (q.includes('snack') || q.includes('sweet')) pool = pool.filter((r) => r.category === 'Snacks & Sweets');

    const top = pool.slice(0, 6);
    if (top.length > 0) {
      const list = top
        .map((r) => `• ${r.name} (${r.region} · ${r.prepMinutes + r.cookMinutes}m · ${r.nutrition.calories} kcal)`)
        .join('\n');
      const reply = `Here are matching dishes from our 60 fixed recipes:\n${list}\nType a dish name (for example, "Cook ${top[0].name}") to load its steps right here.`;
      return {
        reply,
        spokenText: `Here are ${top.length} matching dishes: ${top.map((r) => r.name).join(', ')}. Say or type any dish name to start cooking.`,
      };
    }
  }

  // 10. Multiple dish name matches
  if (matchedDishes.length > 1) {
    const list = matchedDishes
      .slice(0, 5)
      .map((r) => `• ${r.name} (${r.region} · ${r.category})`)
      .join('\n');
    return {
      reply: `I found ${matchedDishes.length} matching recipes:\n${list}\nSelect one from the dropdown or type its exact name to load its steps.`,
    };
  }

  // Default helpful command guide
  const helpMsg =
    `I am your zero-token Recipe Bot for ${targetRecipe.name} (${targetServings} ${targetServings === 1 ? 'person' : 'persons'}). Try commands like:\n` +
    `• "Start" / "Next step" / "Previous" / "Repeat" / "Step 3"\n` +
    `• "Cook for 6 persons" (recalculates every ingredient & step)\n` +
    `• "Read ingredients" or "What is missing?"\n` +
    `• "Nutrition" or "How long does it take?"\n` +
    `• "Cook Gutti Vankaya Kura" (switches to any of the 60 dishes)`;

  return {
    reply: helpMsg,
    spokenText: `I am your recipe bot for ${targetRecipe.name}. You can ask for Start, Next step, Repeat, Read ingredients, Nutrition, or say Cook for 6 persons to scale quantities.`,
  };
}

export interface StudioVoiceOption {
  id: string;
  lang: string;
  label: string;
  accent: string;
}

export const STUDIO_VOICES: StudioVoiceOption[] = [
  { id: 'studio:en-IN', lang: 'en-IN', label: 'Ananya · Indian English', accent: 'Warm & Natural' },
  { id: 'studio:en-GB', lang: 'en-GB', label: 'Clara · British English', accent: 'Clear Studio' },
  { id: 'studio:en-US', lang: 'en-US', label: 'Maya · US English', accent: 'Smooth Studio' },
  { id: 'studio:en-AU', lang: 'en-AU', label: 'Chloe · Australian English', accent: 'Friendly Studio' },
  { id: 'studio:en-IE', lang: 'en-IE', label: 'Nora · Irish English', accent: 'Soft Studio' },
  { id: 'studio:en-ZA', lang: 'en-ZA', label: 'Zara · South African English', accent: 'Crisp Studio' },
];

const SAVED_VOICE_KEY = 'recipe_explorer_voice_id_v2';

export function getSavedVoiceId(): string {
  try {
    const saved = localStorage.getItem(SAVED_VOICE_KEY);
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  return STUDIO_VOICES[0].id;
}

export function saveVoiceId(voiceId: string): void {
  try {
    localStorage.setItem(SAVED_VOICE_KEY, voiceId);
  } catch {
    // ignore storage errors
  }
}

export function formatTextForSpeech(raw: string): string {
  return raw
    .replace(/[•*_`#]/g, '')
    .replace(/(\d+)\s*½/g, '$1 and a half')
    .replace(/(\d+)\s*¼/g, '$1 and a quarter')
    .replace(/(\d+)\s*¾/g, '$1 and three quarters')
    .replace(/½/g, 'half')
    .replace(/¼/g, 'a quarter')
    .replace(/¾/g, 'three quarters')
    .replace(/⅓/g, 'one third')
    .replace(/⅔/g, 'two thirds')
    .replace(/(\d+)\s*[–-]\s*(\d+)/g, '$1 to $2')
    .replace(/\btbsp\b\.?/gi, 'tablespoon')
    .replace(/\btsp\b\.?/gi, 'teaspoon')
    .replace(/\b(\d+)\s*g\b/gi, '$1 grams')
    .replace(/\b(\d+)\s*ml\b/gi, '$1 milliliters')
    .replace(/\s+/g, ' ')
    .trim();
}

const NOVELTY_VOICE_BLOCKLIST =
  /(albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|hysterical|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)/i;

function scoreBrowserVoice(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  const lang = v.lang.toLowerCase();
  let score = 0;

  if (NOVELTY_VOICE_BLOCKLIST.test(v.name)) score -= 100;
  if (name.includes('natural') || name.includes('neural')) score += 50;
  if (name.includes('google')) score += 40;
  if (name.includes('enhanced') || name.includes('premium') || name.includes('siri')) score += 35;
  if (lang === 'en-in') score += 30;
  if (/(neerja|prabhat|rishi|veena|isha|samantha|aria|jenny|guy|daniel|moira|karen|serena|oliver|ava|allison|ryan|sonia|natasha)/i.test(v.name)) {
    score += 25;
  }
  if (!v.localService) score += 10; // cloud-backed Chrome/Edge voices sound much cleaner

  return score;
}

export function getPreferredBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const all = window.speechSynthesis.getVoices();
  const seen = new Set<string>();
  const unique = all.filter((v) => {
    const id = v.voiceURI || `${v.name}::${v.lang}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const english = unique.filter(
    (v) => v.lang.toLowerCase().startsWith('en') && !NOVELTY_VOICE_BLOCKLIST.test(v.name)
  );
  const sorted = [...english].sort((a, b) => {
    const diff = scoreBrowserVoice(b) - scoreBrowserVoice(a);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
  return sorted.length > 0 ? sorted : unique.slice(0, 12);
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeFetchAbort: AbortController | null = null;
let activeSpeechToken = 0;

export function stopAllRecipeSpeech(): void {
  activeSpeechToken += 1;
  if (activeFetchAbort) {
    activeFetchAbort.abort();
    activeFetchAbort = null;
  }
  if (activeAudioEl) {
    activeAudioEl.onended = null;
    activeAudioEl.onerror = null;
    activeAudioEl.onplay = null;
    activeAudioEl.pause();
    activeAudioEl.src = '';
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

// Keep backward-compatible alias
export const stopBrowserVoice = stopAllRecipeSpeech;

export function speakWithBrowserVoice(params: {
  text: string;
  voiceURI?: string;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  window.speechSynthesis.cancel();
  const clean = formatTextForSpeech(params.text);
  const utter = new SpeechSynthesisUtterance(clean);
  utter.rate = params.rate ?? 0.96;
  utter.pitch = 1.02;

  const voices = getPreferredBrowserVoices();
  if (params.voiceURI) {
    const match = window.speechSynthesis
      .getVoices()
      .find((v) => v.voiceURI === params.voiceURI);
    if (match) {
      utter.voice = match;
    } else if (voices[0]) {
      utter.voice = voices[0];
    }
  } else if (voices[0]) {
    utter.voice = voices[0];
  }

  utter.onstart = () => params.onStart?.();
  utter.onend = () => params.onEnd?.();
  utter.onerror = () => params.onError?.();

  window.speechSynthesis.speak(utter);
  return true;
}

export async function speakRecipeText(params: {
  text: string;
  voiceId?: string;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): Promise<boolean> {
  stopAllRecipeSpeech();
  const token = activeSpeechToken;
  const chosenId = params.voiceId || getSavedVoiceId();
  const rate = params.rate ?? 0.98;
  const cleanText = formatTextForSpeech(params.text);

  if (chosenId.startsWith('studio:')) {
    const lang = chosenId.replace('studio:', '') || 'en-IN';
    const controller = new AbortController();
    activeFetchAbort = controller;

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, lang }),
        signal: controller.signal,
      });

      if (token !== activeSpeechToken) return false;
      if (!response.ok) throw new Error(`TTS HTTP ${response.status}`);

      const blob = await response.blob();
      if (token !== activeSpeechToken) return false;

      const url = URL.createObjectURL(blob);
      activeAudioUrl = url;

      const audio = new Audio(url);
      audio.playbackRate = rate;
      if ('preservesPitch' in audio) {
        (audio as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
      }
      activeAudioEl = audio;

      audio.onplay = () => {
        if (token === activeSpeechToken) params.onStart?.();
      };
      audio.onended = () => {
        if (token === activeSpeechToken) {
          if (activeAudioUrl) {
            URL.revokeObjectURL(activeAudioUrl);
            activeAudioUrl = null;
          }
          activeAudioEl = null;
          params.onEnd?.();
        }
      };
      audio.onerror = () => {
        if (token === activeSpeechToken) {
          activeAudioEl = null;
          // Graceful fallback to best natural browser voice
          const ok = speakWithBrowserVoice({
            text: cleanText,
            rate,
            onStart: params.onStart,
            onEnd: params.onEnd,
            onError: params.onError,
          });
          if (!ok) params.onError?.();
        }
      };

      await audio.play();
      return true;
    } catch (err) {
      if (token !== activeSpeechToken) return false;
      if ((err as Error)?.name === 'AbortError') return false;
      // Seamless fallback to highest-ranked device voice
      const ok = speakWithBrowserVoice({
        text: cleanText,
        rate,
        onStart: params.onStart,
        onEnd: params.onEnd,
        onError: params.onError,
      });
      if (!ok) params.onError?.();
      return ok;
    }
  }

  // Device / Browser voice ("browser:<voiceURI>" or raw voiceURI)
  const voiceURI = chosenId.startsWith('browser:')
    ? chosenId.slice('browser:'.length)
    : chosenId;

  const ok = speakWithBrowserVoice({
    text: cleanText,
    voiceURI,
    rate,
    onStart: params.onStart,
    onEnd: params.onEnd,
    onError: params.onError,
  });
  if (!ok) params.onError?.();
  return ok;
}
