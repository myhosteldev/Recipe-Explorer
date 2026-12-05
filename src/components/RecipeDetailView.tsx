import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Users,
  Zap,
  MessageSquare,
} from 'lucide-react';
import type { CartItem, DayOfWeek, MealSlot, Recipe } from '../types';
import { getRecipeImage } from '../data/recipes';
import { DEFAULT_OWNED_STAPLE_IDS, PANTRY_MAP } from '../data/pantry';
import {
  calculatePackCount,
  formatINR,
  getMealKitPrice,
  getScaledIngredientDisplay,
  getScaledSteps,
} from '../utils/scaling';
import { getStepTiming } from '../utils/recipeBot';
import { NutritionChart } from './NutritionChart';
import { TimedRecipeBotPlayer } from './TimedRecipeBotPlayer';

interface RecipeDetailViewProps {
  recipe: Recipe;
  servings: number;
  onChangeServings: (n: number) => void;
  ownedPantryIds: Set<string>;
  onToggleOwned: (pantryId: string) => void;
  onSetOwnedBulk: (ids: string[], owned: boolean) => void;
  onAddMealKit: (recipe: Recipe, servings: number) => void;
  onDirectBuyMealKit: (recipe: Recipe, servings: number) => void;
  onAddIngredientItems: (items: CartItem[], message?: string) => void;
  onDirectBuyItems: (items: CartItem[], sourceLabel: string) => void;
  onAddToMealPlan: (day: DayOfWeek, slot: MealSlot, recipeId: string, servings: number) => void;
  onAskChef: (recipe: Recipe, servings: number) => void;
  onBack: () => void;
}

const PERSON_PRESETS = [1, 2, 4, 6, 8, 12];
const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const MEAL_SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];

export function RecipeDetailView({
  recipe,
  servings,
  onChangeServings,
  ownedPantryIds,
  onToggleOwned,
  onSetOwnedBulk,
  onAddMealKit,
  onDirectBuyMealKit,
  onAddIngredientItems,
  onDirectBuyItems,
  onAddToMealPlan,
  onAskChef,
  onBack,
}: RecipeDetailViewProps) {
  const [planDay, setPlanDay] = useState<DayOfWeek>('Monday');
  const [planSlot, setPlanSlot] = useState<MealSlot>(
    recipe.category === 'Breakfast & Tiffins'
      ? 'Breakfast'
      : recipe.category === 'Snacks & Sweets'
        ? 'Snack'
        : 'Lunch'
  );
  const [showPlanPicker, setShowPlanPicker] = useState(false);

  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  const scaledSteps = useMemo(() => getScaledSteps(recipe, servings), [recipe, servings]);
  const kitPrice = useMemo(() => getMealKitPrice(recipe, servings), [recipe, servings]);
  const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;

  useEffect(() => {
    setActiveStepIndex(0);
    setCompletedSteps(new Set());
  }, [recipe.id]);

  const ingredientRows = useMemo(() => {
    return recipe.ingredients.map((ing) => {
      const pantry = PANTRY_MAP[ing.pantryId];
      const owned = ownedPantryIds.has(ing.pantryId);
      const displayQty = getScaledIngredientDisplay(
        ing.baseAmount,
        ing.unit,
        recipe.baseServings,
        servings
      );
      const packsNeeded = calculatePackCount(
        ing.baseAmount,
        ing.unit,
        recipe.baseServings,
        servings
      );
      return {
        ...ing,
        pantry,
        owned,
        displayQty,
        packsNeeded,
        estimatedCost: (pantry?.price ?? 45) * packsNeeded,
      };
    });
  }, [recipe, servings, ownedPantryIds]);

  const missingRows = useMemo(
    () => ingredientRows.filter((row) => !row.owned && row.pantry),
    [ingredientRows]
  );

  const missingCartItems = useMemo<CartItem[]>(() => {
    const byId = new Map<string, CartItem>();
    for (const row of missingRows) {
      if (!row.pantry) continue;
      const existing = byId.get(row.pantry.id);
      if (existing) {
        existing.quantity = Math.max(existing.quantity, row.packsNeeded);
      } else {
        byId.set(row.pantry.id, {
          key: `ing:${row.pantry.id}`,
          kind: 'ingredient',
          id: row.pantry.id,
          name: row.pantry.name,
          subtitle: `${row.pantry.packSize} · ${row.pantry.aisle}`,
          unitPrice: row.pantry.price,
          quantity: row.packsNeeded,
          aisle: row.pantry.aisle,
        });
      }
    }
    return Array.from(byId.values());
  }, [missingRows]);

  const missingSubtotal = useMemo(
    () => missingCartItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [missingCartItems]
  );

  const toggleStepCompleted = (idx: number) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#63584F] hover:text-[#1C1510] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to all 60 recipes</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-[#63584F]">
          <span className="font-medium text-[#1C1510]">{recipe.region} Cuisine</span>
          <span aria-hidden="true">·</span>
          <span>{recipe.category}</span>
          <span aria-hidden="true">·</span>
          <span
            className={
              recipe.dietary === 'Veg'
                ? 'text-[#2E5E36] font-semibold'
                : 'text-[#C84B14] font-semibold'
            }
          >
            {recipe.dietary}
          </span>
        </div>
      </div>

      {/* Top Split: Visual + Nutrition on Left, Contiguous Scaler & Buy Module on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E5E2DC] rounded-2xl overflow-hidden">
            <div className="aspect-[16/10] w-full bg-[#F3F2EE]">
              <img
                src={getRecipeImage(recipe)}
                alt={recipe.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1510] [text-wrap:balance]">
                  {recipe.name}
                </h1>
                {recipe.subtitle && (
                  <span className="text-base text-[#63584F] font-medium">
                    {recipe.subtitle}
                  </span>
                )}
              </div>
              <p className="text-[15px] text-[#63584F] leading-relaxed">
                {recipe.description}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-xs text-[#63584F] font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#1C1510]" />
                  Prep {recipe.prepMinutes}m · Cook {recipe.cookMinutes}m ({totalMinutes}m total)
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-sans">Spice: {recipe.spiceLevel}</span>
                <span aria-hidden="true">·</span>
                <span>{recipe.steps.length} steps</span>
              </div>
            </div>
          </div>

          <NutritionChart
            nutritionPerServing={recipe.nutrition}
            servings={servings}
            dishName={recipe.name}
          />
        </div>

        {/* Right Sticky Contiguous Scaling & Meal Kit Purchase Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
          <div className="bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-[#1C1510] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#C84B14]" />
                  <span>Cook for How Many Persons?</span>
                </h2>
                <span className="font-mono tabular-nums text-xs text-[#63584F]">
                  Base: {recipe.baseServings}
                </span>
              </div>
              <p className="text-xs text-[#63584F]">
                Ingredients, step amounts, nutrition totals, voice readout, and kit price calculate
                per person automatically.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-3">
              <button
                type="button"
                aria-label="Decrease persons"
                onClick={() => onChangeServings(Math.max(1, servings - 1))}
                disabled={servings <= 1}
                className="w-10 h-10 rounded-lg bg-white border border-[#E5E2DC] flex items-center justify-center text-[#1C1510] hover:bg-[#F3F2EE] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="text-center">
                <div className="font-mono tabular-nums text-2xl font-semibold text-[#1C1510] leading-none">
                  {servings}
                </div>
                <div className="text-xs text-[#63584F] mt-1">
                  {servings === 1 ? 'Person' : 'Persons'}
                </div>
              </div>

              <button
                type="button"
                aria-label="Increase persons"
                onClick={() => onChangeServings(Math.min(24, servings + 1))}
                disabled={servings >= 24}
                className="w-10 h-10 rounded-lg bg-white border border-[#E5E2DC] flex items-center justify-center text-[#1C1510] hover:bg-[#F3F2EE] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {PERSON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeServings(preset)}
                  className={`py-2 text-xs font-mono tabular-nums font-semibold rounded-lg transition-colors cursor-pointer ${
                    servings === preset
                      ? 'bg-[#1C1510] text-white'
                      : 'bg-[#F3F2EE] text-[#1C1510] hover:bg-[#E5E2DC]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="pt-5 border-t border-[#E5E2DC] space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#1C1510]">
                    Pre-Portioned Meal Kit
                  </p>
                  <p className="text-xs text-[#63584F]">
                    Exact fresh produce, whole spices &amp; tempering for {servings}{' '}
                    {servings === 1 ? 'person' : 'persons'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#1C1510]">
                    {formatINR(kitPrice)}
                  </p>
                  <p className="font-mono tabular-nums text-[11px] text-[#2E5E36]">
                    {formatINR(Math.round(kitPrice / servings))}/person
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onAddMealKit(recipe, servings)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add Kit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDirectBuyMealKit(recipe, servings)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-4 h-4" />
                  <span>Buy Kit Now</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E2DC] space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPlanPicker((v) => !v)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1510] border border-[#E5E2DC] hover:bg-[#F3F2EE] rounded-lg transition-colors cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[#2E5E36]" />
                  <span>Add to Meal Plan</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAskChef(recipe, servings)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1510] border border-[#E5E2DC] hover:bg-[#F3F2EE] rounded-lg transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#C84B14]" />
                  <span>Open Recipe Bot</span>
                </button>
              </div>

              {showPlanPicker && (
                <div className="bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={planDay}
                      onChange={(e) => setPlanDay(e.target.value as DayOfWeek)}
                      className="px-2.5 py-2 text-xs bg-white border border-[#E5E2DC] rounded-lg text-[#1C1510]"
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={planSlot}
                      onChange={(e) => setPlanSlot(e.target.value as MealSlot)}
                      className="px-2.5 py-2 text-xs bg-white border border-[#E5E2DC] rounded-lg text-[#1C1510]"
                    >
                      {MEAL_SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToMealPlan(planDay, planSlot, recipe.id, servings);
                      setShowPlanPicker(false);
                    }}
                    className="w-full py-2 text-xs font-semibold text-white bg-[#2E5E36] hover:bg-[#234A2A] rounded-lg transition-colors cursor-pointer"
                  >
                    Save to {planDay} {planSlot} ({servings} {servings === 1 ? 'person' : 'persons'})
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Split: Interactive Ingredient Check & Timed Recipe Bot + Preparation Method */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold text-[#1C1510]">
                Ingredient Check
              </h2>
              <span className="font-mono tabular-nums text-xs text-[#63584F]">
                For {servings} {servings === 1 ? 'person' : 'persons'}
              </span>
            </div>
            <p className="text-xs text-[#63584F] leading-relaxed">
              Tick off items you already have in your kitchen. Unchecked items are marked{' '}
              <strong className="text-[#C84B14]">Missing</strong> and ready to add to cart or buy
              directly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs pb-3 border-b border-[#E5E2DC]">
            <button
              type="button"
              onClick={() =>
                onSetOwnedBulk(
                  recipe.ingredients
                    .map((i) => i.pantryId)
                    .filter((id) => DEFAULT_OWNED_STAPLE_IDS.includes(id)),
                  true
                )
              }
              className="px-2.5 py-1.5 bg-[#F3F2EE] hover:bg-[#E5E2DC] text-[#1C1510] font-medium rounded-md transition-colors cursor-pointer"
            >
              Have Pantry Staples
            </button>
            <button
              type="button"
              onClick={() =>
                onSetOwnedBulk(
                  recipe.ingredients.map((i) => i.pantryId),
                  true
                )
              }
              className="px-2.5 py-1.5 bg-[#F3F2EE] hover:bg-[#E5E2DC] text-[#1C1510] font-medium rounded-md transition-colors cursor-pointer"
            >
              Have All
            </button>
            <button
              type="button"
              onClick={() =>
                onSetOwnedBulk(
                  recipe.ingredients.map((i) => i.pantryId),
                  false
                )
              }
              className="px-2.5 py-1.5 bg-[#F3F2EE] hover:bg-[#E5E2DC] text-[#1C1510] font-medium rounded-md transition-colors cursor-pointer"
            >
              Uncheck All
            </button>
          </div>

          <ul className="divide-y divide-[#F3F2EE]">
            {ingredientRows.map((row, index) => (
              <li
                key={`${row.pantryId}-${index}`}
                className="py-3 flex items-start justify-between gap-3"
              >
                <label className="flex items-start gap-3 flex-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={row.owned}
                    onChange={() => onToggleOwned(row.pantryId)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#2E5E36] cursor-pointer shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span
                        className={`text-sm font-medium ${
                          row.owned ? 'line-through text-[#8A7E74]' : 'text-[#1C1510]'
                        }`}
                      >
                        {row.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#C84B14]">
                        {row.displayQty}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#63584F] mt-0.5">
                      {row.owned ? (
                        <span className="text-[#2E5E36] font-medium">In your kitchen</span>
                      ) : (
                        <>
                          <span className="text-[#C84B14] font-semibold">Missing</span>
                          <span aria-hidden="true">·</span>
                          {row.pantry && (
                            <span className="font-mono tabular-nums">
                              {row.packsNeeded} × {row.pantry.packSize} (
                              {formatINR(row.estimatedCost)})
                            </span>
                          )}
                        </>
                      )}
                      {row.note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{row.note}</span>
                        </>
                      )}
                    </div>
                  </div>
                </label>

                {!row.owned && row.pantry && (
                  <button
                    type="button"
                    onClick={() =>
                      onAddIngredientItems(
                        [
                          {
                            key: `ing:${row.pantry!.id}`,
                            kind: 'ingredient',
                            id: row.pantry!.id,
                            name: row.pantry!.name,
                            subtitle: `${row.pantry!.packSize} · ${row.pantry!.aisle}`,
                            unitPrice: row.pantry!.price,
                            quantity: row.packsNeeded,
                            aisle: row.pantry!.aisle,
                          },
                        ],
                        `Added ${row.pantry!.name} to cart`
                      )
                    }
                    className="px-2.5 py-1 text-xs font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-md transition-colors shrink-0 cursor-pointer"
                  >
                    + Add
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-[#E5E2DC]">
            {missingCartItems.length === 0 ? (
              <div className="bg-[#EDF4EE] border border-[#2E5E36]/20 rounded-xl p-4 flex items-center gap-3">
                <Check className="w-5 h-5 text-[#2E5E36] shrink-0" />
                <div className="text-xs text-[#1C1510]">
                  <p className="font-semibold text-[#2E5E36]">All ingredients available</p>
                  <p className="text-[#63584F] mt-0.5">
                    You have everything checked off to cook {recipe.name} for {servings}{' '}
                    {servings === 1 ? 'person' : 'persons'}.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1C1510]">
                      {missingCartItems.length} of {recipe.ingredients.length} ingredients missing
                    </p>
                    <p className="text-xs text-[#63584F]">
                      Scaled packs for {servings} {servings === 1 ? 'person' : 'persons'}
                    </p>
                  </div>
                  <p className="font-mono tabular-nums text-lg font-semibold text-[#1C1510]">
                    {formatINR(missingSubtotal)}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onAddIngredientItems(
                        missingCartItems,
                        `Added ${missingCartItems.length} missing ingredients to cart`
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#1C1510] bg-white border border-[#E5E2DC] hover:bg-[#F3F2EE] rounded-lg transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add Missing to Cart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDirectBuyItems(
                        missingCartItems,
                        `Missing items for ${recipe.name} (${servings} ${servings === 1 ? 'person' : 'persons'})`
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Buy Missing Now</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Timed Recipe Bot Player + Numbered Method */}
        <section className="lg:col-span-7 space-y-5">
          <TimedRecipeBotPlayer
            recipe={recipe}
            servings={servings}
            scaledSteps={scaledSteps}
            activeStepIndex={activeStepIndex}
            onChangeActiveStep={setActiveStepIndex}
            onStepCompleted={(idx) =>
              setCompletedSteps((prev) => new Set(prev).add(idx))
            }
            completedStepsCount={completedSteps.size}
            onResetCompleted={() => setCompletedSteps(new Set())}
          />

          <div className="bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#E5E2DC]">
              <h2 className="font-display text-2xl font-semibold text-[#1C1510]">
                Preparation Method
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#63584F] font-mono tabular-nums">
                  {completedSteps.size}/{scaledSteps.length} done
                </span>
                {completedSteps.size > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompletedSteps(new Set());
                      setActiveStepIndex(0);
                    }}
                    className="text-xs font-semibold text-[#C84B14] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <ol className="space-y-3">
              {scaledSteps.map((step, idx) => {
                const isActive = idx === activeStepIndex;
                const isDone = completedSteps.has(idx);
                const timing = getStepTiming(step);
                return (
                  <li
                    key={idx}
                    onClick={() => setActiveStepIndex(idx)}
                    className={`p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                      isActive
                        ? 'bg-[#FAFAF9] border-[#C84B14]'
                        : 'bg-white border-[#E5E2DC] hover:border-[#CFCAC2]'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`Mark step ${idx + 1} complete`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleStepCompleted(idx);
                      }}
                      className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-semibold shrink-0 transition-colors cursor-pointer ${
                        isDone
                          ? 'bg-[#2E5E36] text-white'
                          : isActive
                            ? 'bg-[#C84B14] text-white'
                            : 'bg-[#F3F2EE] text-[#1C1510]'
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </button>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-[15px] leading-relaxed ${
                          isDone ? 'line-through text-[#8A7E74]' : 'text-[#1C1510]'
                        }`}
                      >
                        {step}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#63584F] mt-1">
                        Step time: {timing.label}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}
