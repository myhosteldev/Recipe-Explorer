import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  CartItem,
  DayOfWeek,
  MealSlot,
  Recipe,
  WeeklyMealPlan,
} from '../types';
import { ALL_RECIPES, RECIPE_MAP } from '../data/recipes';
import { PANTRY_MAP } from '../data/pantry';
import {
  calculatePackCount,
  formatINR,
  getMealKitPrice,
} from '../utils/scaling';

interface MealPlannerViewProps {
  mealPlan: WeeklyMealPlan;
  ownedPantryIds: Set<string>;
  onToggleOwned: (pantryId: string) => void;
  onAssignMeal: (day: DayOfWeek, slot: MealSlot, recipeId: string, servings: number) => void;
  onRemoveMeal: (day: DayOfWeek, slot: MealSlot) => void;
  onLoadStarterWeek: () => void;
  onClearWeek: () => void;
  onOpenRecipe: (recipe: Recipe, servings?: number) => void;
  onAddItemsToCart: (items: CartItem[], toastMsg?: string) => void;
  onDirectBuyItems: (items: CartItem[], sourceLabel: string) => void;
}

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];

export function MealPlannerView({
  mealPlan,
  ownedPantryIds,
  onToggleOwned,
  onAssignMeal,
  onRemoveMeal,
  onLoadStarterWeek,
  onClearWeek,
  onOpenRecipe,
  onAddItemsToCart,
  onDirectBuyItems,
}: MealPlannerViewProps) {
  const [pickerTarget, setPickerTarget] = useState<{
    day: DayOfWeek;
    slot: MealSlot;
  } | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerServings, setPickerServings] = useState(4);

  const plannedEntries = useMemo(() => {
    const list: Array<{
      day: DayOfWeek;
      slot: MealSlot;
      recipe: Recipe;
      servings: number;
    }> = [];
    for (const day of DAYS) {
      for (const slot of SLOTS) {
        const entry = mealPlan[day]?.[slot];
        if (entry && RECIPE_MAP[entry.recipeId]) {
          list.push({
            day,
            slot,
            recipe: RECIPE_MAP[entry.recipeId],
            servings: entry.servings,
          });
        }
      }
    }
    return list;
  }, [mealPlan]);

  // Consolidate ingredients across all planned meals
  const consolidatedIngredients = useMemo(() => {
    const map = new Map<
      string,
      {
        pantryId: string;
        packsNeeded: number;
        usedInCount: number;
      }
    >();

    for (const { recipe, servings } of plannedEntries) {
      for (const ing of recipe.ingredients) {
        if (!PANTRY_MAP[ing.pantryId]) continue;
        const packs = calculatePackCount(
          ing.baseAmount,
          ing.unit,
          recipe.baseServings,
          servings
        );
        const existing = map.get(ing.pantryId);
        if (existing) {
          existing.packsNeeded = Math.min(8, existing.packsNeeded + (packs > 1 ? 1 : 0));
          existing.usedInCount += 1;
        } else {
          map.set(ing.pantryId, {
            pantryId: ing.pantryId,
            packsNeeded: packs,
            usedInCount: 1,
          });
        }
      }
    }

    return Array.from(map.values())
      .map((entry) => {
        const pantry = PANTRY_MAP[entry.pantryId];
        return {
          ...entry,
          pantry,
          owned: ownedPantryIds.has(entry.pantryId),
        };
      })
      .sort((a, b) => Number(a.owned) - Number(b.owned) || a.pantry.name.localeCompare(b.pantry.name));
  }, [plannedEntries, ownedPantryIds]);

  const missingWeeklyCartItems = useMemo<CartItem[]>(() => {
    return consolidatedIngredients
      .filter((i) => !i.owned)
      .map((i) => ({
        key: `ing:${i.pantry.id}`,
        kind: 'ingredient',
        id: i.pantry.id,
        name: i.pantry.name,
        subtitle: `${i.pantry.packSize} · ${i.pantry.aisle}`,
        unitPrice: i.pantry.price,
        quantity: i.packsNeeded,
        aisle: i.pantry.aisle,
      }));
  }, [consolidatedIngredients]);

  const missingWeeklyTotal = useMemo(
    () => missingWeeklyCartItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [missingWeeklyCartItems]
  );

  const weeklyMealKitItems = useMemo<CartItem[]>(() => {
    return plannedEntries.map(({ recipe, servings }) => ({
      key: `kit:${recipe.id}:${servings}`,
      kind: 'meal-kit',
      id: recipe.id,
      name: `${recipe.name} Meal Kit`,
      subtitle: `${recipe.region} · Serves ${servings} ${servings === 1 ? 'person' : 'persons'}`,
      unitPrice: getMealKitPrice(recipe, servings),
      quantity: 1,
      servings,
      region: recipe.region,
      category: recipe.category,
    }));
  }, [plannedEntries]);

  const weeklyKitsTotal = useMemo(
    () => weeklyMealKitItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [weeklyMealKitItems]
  );

  const pickerRecipes = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return ALL_RECIPES;
    return ALL_RECIPES.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.subtitle || '').toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [pickerSearch]);

  return (
    <div className="space-y-8">
      {/* Header Bar */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-[#1C1510]">
            Weekly Meal Planner
          </h1>
          <p className="text-sm text-[#63584F]">
            Plan authentic Andhra &amp; Telangana meals across the week, track daily nutrition, and
            buy only missing ingredients or ready-to-cook kits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onLoadStarterWeek}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-lg transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C84B14]" />
            <span>Load Curated Telugu Week</span>
          </button>
          {plannedEntries.length > 0 && (
            <button
              type="button"
              onClick={onClearWeek}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#63584F] hover:text-[#C84B14] border border-[#E5E2DC] rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* 7-Day Schedule Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {DAYS.map((day) => {
          const dayMeals = SLOTS.map((slot) => {
            const entry = mealPlan[day]?.[slot];
            return {
              slot,
              entry,
              recipe: entry ? RECIPE_MAP[entry.recipeId] : undefined,
            };
          });

          const dayNutrition = dayMeals.reduce(
            (acc, m) => {
              if (!m.recipe) return acc;
              return {
                calories: acc.calories + m.recipe.nutrition.calories,
                protein: acc.protein + m.recipe.nutrition.protein,
                carbs: acc.carbs + m.recipe.nutrition.carbs,
                fat: acc.fat + m.recipe.nutrition.fat,
              };
            },
            { calories: 0, protein: 0, carbs: 0, fat: 0 }
          );

          return (
            <section
              key={day}
              className="bg-white border border-[#E5E2DC] rounded-xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-baseline justify-between pb-2.5 border-b border-[#E5E2DC]">
                  <h2 className="font-display text-lg font-semibold text-[#1C1510]">{day}</h2>
                  <span className="font-mono tabular-nums text-xs text-[#63584F]">
                    {dayNutrition.calories > 0 ? `${dayNutrition.calories} kcal/p` : 'Open'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {dayMeals.map(({ slot, entry, recipe }) => (
                    <div
                      key={slot}
                      className="rounded-lg border border-[#F3F2EE] bg-[#FAFAF9] p-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#63584F] mb-1">
                        <span className="font-medium">{slot}</span>
                        {recipe && entry && (
                          <button
                            type="button"
                            onClick={() => onRemoveMeal(day, slot)}
                            aria-label={`Remove ${recipe.name} from ${day} ${slot}`}
                            className="text-[#8A7E74] hover:text-[#C84B14] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {recipe && entry ? (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenRecipe(recipe, entry.servings)}
                            className="block text-left text-sm font-semibold text-[#1C1510] hover:text-[#C84B14] transition-colors leading-snug cursor-pointer"
                          >
                            {recipe.name}
                          </button>
                          <div className="flex items-center justify-between text-[11px] text-[#63584F] font-mono tabular-nums">
                            <span>
                              {recipe.nutrition.calories} kcal · {recipe.nutrition.protein}g P
                            </span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label="Decrease servings"
                                onClick={() =>
                                  onAssignMeal(
                                    day,
                                    slot,
                                    recipe.id,
                                    Math.max(1, entry.servings - 1)
                                  )
                                }
                                className="w-5 h-5 rounded bg-white border border-[#E5E2DC] flex items-center justify-center hover:bg-[#F3F2EE] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-1 text-[#1C1510] font-semibold">
                                {entry.servings}p
                              </span>
                              <button
                                type="button"
                                aria-label="Increase servings"
                                onClick={() =>
                                  onAssignMeal(
                                    day,
                                    slot,
                                    recipe.id,
                                    Math.min(16, entry.servings + 1)
                                  )
                                }
                                className="w-5 h-5 rounded bg-white border border-[#E5E2DC] flex items-center justify-center hover:bg-[#F3F2EE] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPickerTarget({ day, slot });
                            setPickerSearch('');
                            setPickerServings(4);
                          }}
                          className="w-full py-1.5 text-xs text-[#63584F] hover:text-[#C84B14] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add dish</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {dayNutrition.calories > 0 && (
                <div className="pt-2.5 border-t border-[#F3F2EE] grid grid-cols-3 gap-1 text-center text-[11px] font-mono tabular-nums text-[#63584F]">
                  <div>
                    <span className="text-[#2E5E36] font-semibold">
                      {Math.round(dayNutrition.protein)}g
                    </span>{' '}
                    P
                  </div>
                  <div>
                    <span className="text-[#C84B14] font-semibold">
                      {Math.round(dayNutrition.carbs)}g
                    </span>{' '}
                    C
                  </div>
                  <div>
                    <span className="text-[#B7791F] font-semibold">
                      {Math.round(dayNutrition.fat)}g
                    </span>{' '}
                    F
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Consolidated Weekly Ingredient Check & Direct Order Section */}
      <section className="bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E5E2DC]">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C1510]">
              Weekly Consolidated Grocery &amp; Kit Checkout
            </h2>
            <p className="text-sm text-[#63584F] mt-0.5">
              {plannedEntries.length === 0
                ? 'Add dishes to your weekly calendar above to generate your consolidated ingredient checklist.'
                : `${plannedEntries.length} planned meals · ${consolidatedIngredients.length} unique pantry items (${missingWeeklyCartItems.length} missing).`}
            </p>
          </div>

          {plannedEntries.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              {missingWeeklyCartItems.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onAddItemsToCart(
                        missingWeeklyCartItems,
                        `Added ${missingWeeklyCartItems.length} missing weekly ingredients to cart`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-lg transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add Missing Items ({formatINR(missingWeeklyTotal)})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDirectBuyItems(
                        missingWeeklyCartItems,
                        `Weekly Missing Ingredients (${missingWeeklyCartItems.length} items)`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Buy Missing Now ({formatINR(missingWeeklyTotal)})</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() =>
                  onAddItemsToCart(
                    weeklyMealKitItems,
                    `Added ${weeklyMealKitItems.length} weekly meal kits to cart`
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#2E5E36] hover:bg-[#234A2A] rounded-lg transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Add All Meal Kits ({formatINR(weeklyKitsTotal)})</span>
              </button>
            </div>
          )}
        </div>

        {plannedEntries.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {consolidatedIngredients.map((item) => (
              <label
                key={item.pantryId}
                className={`p-3 rounded-xl border flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                  item.owned
                    ? 'bg-[#FAFAF9] border-[#E5E2DC]'
                    : 'bg-white border-[#E5E2DC] hover:border-[#C84B14]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={item.owned}
                    onChange={() => onToggleOwned(item.pantryId)}
                    className="mt-0.5 w-4 h-4 accent-[#2E5E36] shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        item.owned ? 'line-through text-[#8A7E74]' : 'text-[#1C1510]'
                      }`}
                    >
                      {item.pantry.name}
                    </p>
                    <p className="text-[11px] text-[#63584F] mt-0.5">
                      {item.owned ? (
                        <span className="text-[#2E5E36] font-medium inline-flex items-center gap-1">
                          <Check className="w-3 h-3" /> In kitchen
                        </span>
                      ) : (
                        <span className="text-[#C84B14] font-semibold">Missing</span>
                      )}{' '}
                      · Used in {item.usedInCount} {item.usedInCount === 1 ? 'meal' : 'meals'}
                    </p>
                  </div>
                </div>
                {!item.owned && (
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p className="text-xs font-semibold text-[#1C1510]">
                      {formatINR(item.pantry.price * item.packsNeeded)}
                    </p>
                    <p className="text-[10px] text-[#63584F]">
                      {item.packsNeeded} × {item.pantry.packSize}
                    </p>
                  </div>
                )}
              </label>
            ))}
          </div>
        )}
      </section>

      {/* Recipe Picker Modal for Adding to Slot */}
      {pickerTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Choose recipe for ${pickerTarget.day} ${pickerTarget.slot}`}
        >
          <div className="bg-white border border-[#E5E2DC] rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="p-5 border-b border-[#E5E2DC] flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#1C1510]">
                  Select Dish · {pickerTarget.day} {pickerTarget.slot}
                </h3>
                <p className="text-xs text-[#63584F] mt-0.5">
                  Choose any of our 60 Andhra &amp; Telangana recipes and set servings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                aria-label="Close dish selector"
                className="p-2 text-[#63584F] hover:text-[#1C1510] rounded-lg hover:bg-[#F3F2EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-[#E5E2DC] flex flex-wrap items-center gap-3 bg-[#FAFAF9]">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#63584F] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Filter dishes..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14]"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#63584F] font-medium">Persons:</span>
                <div className="inline-flex items-center gap-1 bg-white border border-[#E5E2DC] rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setPickerServings((s) => Math.max(1, s - 1))}
                    className="w-6 h-6 flex items-center justify-center hover:bg-[#F3F2EE] rounded cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-mono tabular-nums font-semibold px-2">
                    {pickerServings}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickerServings((s) => Math.min(16, s + 1))}
                    className="w-6 h-6 flex items-center justify-center hover:bg-[#F3F2EE] rounded cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            <div className="overflow-y-auto p-4 divide-y divide-[#F3F2EE]">
              {pickerRecipes.map((r) => (
                <div
                  key={r.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1C1510]">
                      {r.name}{' '}
                      {r.subtitle && (
                        <span className="text-xs font-normal text-[#63584F]">
                          · {r.subtitle}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#63584F] mt-0.5 font-mono tabular-nums">
                      <span className="font-sans">{r.region} · {r.category}</span> ·{' '}
                      {r.nutrition.calories} kcal · {r.nutrition.protein}g protein
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAssignMeal(pickerTarget.day, pickerTarget.slot, r.id, pickerServings);
                      setPickerTarget(null);
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Select
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
