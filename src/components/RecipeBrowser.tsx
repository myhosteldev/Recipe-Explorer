import { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  Volume2,
  Clock,
  ShoppingBag,
  X,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  DietaryType,
  Recipe,
  RecipeCategory,
  Region,
  SpiceLevel,
} from '../types';
import {
  ALL_RECIPES,
  HERO_IMAGE,
  LOGO_IMAGE,
  RECIPE_CATEGORIES,
  getRecipeImage,
} from '../data/recipes';
import { formatINR, getMealKitPrice } from '../utils/scaling';

interface RecipeBrowserProps {
  onSelectRecipe: (recipe: Recipe) => void;
  onAddMealKit: (recipe: Recipe, servings: number) => void;
  onOpenVoiceChef: (recipe?: Recipe) => void;
}

type TimeFilter = 'all' | 'under30' | '30to45' | 'over45';
type CalorieFilter = 'all' | 'under200' | '200to350' | 'over350';
type SortOption = 'featured' | 'quickest' | 'low-cal' | 'high-protein' | 'low-price';

export function RecipeBrowser({
  onSelectRecipe,
  onAddMealKit,
  onOpenVoiceChef,
}: RecipeBrowserProps) {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<'All' | Region>('All');
  const [category, setCategory] = useState<'All' | RecipeCategory>('All');
  const [dietary, setDietary] = useState<'All' | DietaryType>('All');
  const [spice, setSpice] = useState<'All' | SpiceLevel>('All');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [calorieFilter, setCalorieFilter] = useState<CalorieFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const hasActiveFilters =
    query.trim() !== '' ||
    region !== 'All' ||
    category !== 'All' ||
    dietary !== 'All' ||
    spice !== 'All' ||
    timeFilter !== 'all' ||
    calorieFilter !== 'all' ||
    sortBy !== 'featured';

  const resetFilters = () => {
    setQuery('');
    setRegion('All');
    setCategory('All');
    setDietary('All');
    setSpice('All');
    setTimeFilter('all');
    setCalorieFilter('all');
    setSortBy('featured');
  };

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ALL_RECIPES.filter((r) => {
      if (region !== 'All' && r.region !== region) return false;
      if (category !== 'All' && r.category !== category) return false;
      if (dietary !== 'All' && r.dietary !== dietary) return false;
      if (spice !== 'All' && r.spiceLevel !== spice) return false;

      const totalMin = r.prepMinutes + r.cookMinutes;
      if (timeFilter === 'under30' && totalMin >= 30) return false;
      if (timeFilter === '30to45' && (totalMin < 30 || totalMin > 45)) return false;
      if (timeFilter === 'over45' && totalMin <= 45) return false;

      const cal = r.nutrition.calories;
      if (calorieFilter === 'under200' && cal >= 200) return false;
      if (calorieFilter === '200to350' && (cal < 200 || cal > 350)) return false;
      if (calorieFilter === 'over350' && cal <= 350) return false;

      if (q) {
        const inTitle = r.name.toLowerCase().includes(q);
        const inSub = (r.subtitle || '').toLowerCase().includes(q);
        const inDesc = r.description.toLowerCase().includes(q);
        const inIng = r.ingredients.some((i) => i.name.toLowerCase().includes(q));
        if (!inTitle && !inSub && !inDesc && !inIng) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'quickest') {
      sorted.sort((a, b) => a.prepMinutes + a.cookMinutes - (b.prepMinutes + b.cookMinutes));
    } else if (sortBy === 'low-cal') {
      sorted.sort((a, b) => a.nutrition.calories - b.nutrition.calories);
    } else if (sortBy === 'high-protein') {
      sorted.sort((a, b) => b.nutrition.protein - a.nutrition.protein);
    } else if (sortBy === 'low-price') {
      sorted.sort((a, b) => a.kitPricePerServing - b.kitPricePerServing);
    }
    return sorted;
  }, [query, region, category, dietary, spice, timeFilter, calorieFilter, sortBy]);

  return (
    <div className="space-y-10">
      {/* Editorial Storefront Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-[#E5E2DC] rounded-2xl overflow-hidden">
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <img
                src={LOGO_IMAGE}
                alt="Recipe Explorer — Andhra & Telangana Recipes"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-[#E5E2DC] shrink-0"
              />
              <div>
                <p className="text-xs font-medium text-[#63584F]">
                  Discover · Cook · Enjoy
                </p>
                <p className="text-sm font-semibold text-[#2E5E36]">
                  Andhra Pradesh &amp; Telangana Kitchen
                </p>
              </div>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-tight text-[#1C1510] leading-[1.12] [text-wrap:balance]">
              Sixty authentic Telugu recipes, scaled for your table and delivered fresh.
            </h1>

            <p className="text-[15px] text-[#63584F] leading-relaxed max-w-xl">
              Adjust any Andhra or Telangana dish for 1 to 12+ persons with automatic ingredient
              scaling, live nutrition charts, missing-item direct checkout, pre-portioned meal kits,
              and hands-free spoken step-by-step guidance.
            </p>
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#catalog"
                className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors whitespace-nowrap"
              >
                Explore 60 Recipes
              </a>
              <button
                type="button"
                onClick={() => onOpenVoiceChef(ALL_RECIPES[0])}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E7E5DE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-[#C84B14]" />
                <span>Open Recipe Bot</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E5E2DC] text-left">
              <div>
                <p className="font-mono tabular-nums text-lg font-semibold text-[#1C1510]">60</p>
                <p className="text-xs text-[#63584F]">Andhra &amp; Telangana dishes</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-lg font-semibold text-[#1C1510]">1–12+</p>
                <p className="text-xs text-[#63584F]">Live person scaling</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-lg font-semibold text-[#1C1510]">90 min</p>
                <p className="text-xs text-[#63584F]">Fresh kit &amp; pantry delivery</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-full bg-[#F3F2EE]">
          <img
            src={HERO_IMAGE}
            alt="Traditional Andhra and Telangana feast served on a banana leaf with pulihora, gutti vankaya, pesarattu, and pachadis"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Advanced Search & Multi-Facet Filter Workspace */}
      <section id="catalog" className="space-y-6 scroll-mt-20">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#63584F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 60 dishes or ingredients (e.g. Gongura, Pesarattu, Peanuts, Natu Kodi)..."
                className="w-full pl-10 pr-9 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] placeholder:text-[#8A7E74] focus:outline-none focus:border-[#C84B14] focus:bg-white transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#63584F] hover:text-[#1C1510] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Region Segmented Control */}
            <div className="inline-flex items-center p-1 bg-[#F3F2EE] rounded-lg shrink-0">
              {(['All', 'Andhra', 'Telangana'] as const).map((reg) => {
                const active = region === reg;
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegion(reg)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-[#1C1510] font-semibold shadow-xs'
                        : 'text-[#63584F] hover:text-[#1C1510]'
                    }`}
                  >
                    {reg === 'All' ? 'All Regions (60)' : `${reg} (30)`}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showAdvanced
                  ? 'bg-[#1C1510] text-white border-[#1C1510]'
                  : 'bg-white text-[#1C1510] border-[#E5E2DC] hover:bg-[#F3F2EE]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>
          </div>

          {/* Category Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategory('All')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === 'All'
                  ? 'bg-[#C84B14] text-white font-semibold'
                  : 'bg-[#F3F2EE] text-[#63584F] hover:text-[#1C1510]'
              }`}
            >
              All Categories
            </button>
            {RECIPE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-[#C84B14] text-white font-semibold'
                    : 'bg-[#F3F2EE] text-[#63584F] hover:text-[#1C1510]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Expandable Advanced Filters */}
          {showAdvanced && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-[#E5E2DC]">
              <div>
                <label className="block text-xs font-medium text-[#63584F] mb-1">
                  Dietary
                </label>
                <select
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value as 'All' | DietaryType)}
                  className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14]"
                >
                  <option value="All">All Diets</option>
                  <option value="Veg">Vegetarian</option>
                  <option value="Non-Veg">Non-Vegetarian</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#63584F] mb-1">
                  Spice Level
                </label>
                <select
                  value={spice}
                  onChange={(e) => setSpice(e.target.value as 'All' | SpiceLevel)}
                  className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14]"
                >
                  <option value="All">Any Spice</option>
                  <option value="Mild">Mild</option>
                  <option value="Medium">Medium</option>
                  <option value="Spicy">Spicy</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#63584F] mb-1">
                  Total Time
                </label>
                <select
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
                  className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14]"
                >
                  <option value="all">Any Time</option>
                  <option value="under30">Quick (Under 30 min)</option>
                  <option value="30to45">Standard (30–45 min)</option>
                  <option value="over45">Slow &amp; Traditional (45+ min)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#63584F] mb-1">
                  Calories / Person
                </label>
                <select
                  value={calorieFilter}
                  onChange={(e) => setCalorieFilter(e.target.value as CalorieFilter)}
                  className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14]"
                >
                  <option value="all">Any Calories</option>
                  <option value="under200">Light (Under 200 kcal)</option>
                  <option value="200to350">Balanced (200–350 kcal)</option>
                  <option value="over350">Hearty (350+ kcal)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#63584F] mb-1">
                  Sort By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full px-3 py-2 text-xs bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14]"
                >
                  <option value="featured">Featured Order</option>
                  <option value="quickest">Quickest to Cook</option>
                  <option value="low-cal">Lowest Calories</option>
                  <option value="high-protein">Highest Protein</option>
                  <option value="low-price">Lowest Kit Price</option>
                </select>
              </div>
            </div>
          )}

          {/* Active Results Summary */}
          <div className="flex items-center justify-between text-xs text-[#63584F] pt-1">
            <span>
              Showing{' '}
              <strong className="font-mono tabular-nums text-[#1C1510]">
                {filteredRecipes.length}
              </strong>{' '}
              of {ALL_RECIPES.length} authentic recipes
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[#C84B14] hover:underline font-medium cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {filteredRecipes.length === 0 ? (
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-12 text-center space-y-3">
            <UtensilsCrossed className="w-8 h-8 text-[#63584F] mx-auto" />
            <h3 className="font-display text-xl font-semibold text-[#1C1510]">
              No matching recipes found
            </h3>
            <p className="text-sm text-[#63584F] max-w-md mx-auto">
              Try clearing one of your spice, calorie, or time filters to explore more Andhra and
              Telangana dishes.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 px-4 py-2 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors cursor-pointer"
            >
              Show All 60 Recipes
            </button>
          </div>
        ) : (
          /* Uniform 3-Column Storefront Recipe Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRecipes.map((recipe) => {
              const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;
              const kitForTwo = getMealKitPrice(recipe, 2);

              return (
                <article
                  key={recipe.id}
                  className="group bg-white border border-[#E5E2DC] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onSelectRecipe(recipe)}
                    className="block text-left w-full focus-visible:outline-2 focus-visible:outline-[#C84B14] cursor-pointer"
                  >
                    <div className="aspect-[4/3] w-full bg-[#F3F2EE] overflow-hidden relative">
                      <img
                        src={getRecipeImage(recipe)}
                        alt={`${recipe.name} — ${recipe.region} ${recipe.category}`}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      {/* Clean unboxed metadata with typographic separators */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#63584F]">
                        <span className="font-medium text-[#1C1510]">{recipe.region}</span>
                        <span aria-hidden="true">·</span>
                        <span>{recipe.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            recipe.dietary === 'Veg'
                              ? 'text-[#2E5E36] font-medium'
                              : 'text-[#C84B14] font-medium'
                          }
                        >
                          {recipe.dietary}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectRecipe(recipe)}
                        className="block text-left w-full cursor-pointer"
                      >
                        <h3 className="font-display text-lg font-semibold text-[#1C1510] group-hover:text-[#C84B14] transition-colors leading-snug">
                          {recipe.name}
                          {recipe.subtitle && (
                            <span className="font-sans text-xs font-normal text-[#63584F] ml-2">
                              {recipe.subtitle}
                            </span>
                          )}
                        </h3>
                      </button>

                      <p className="text-sm text-[#63584F] line-clamp-2 leading-relaxed">
                        {recipe.description}
                      </p>

                      {/* Quiet single-line nutrition & time stats */}
                      <div className="flex items-center gap-3 pt-1 text-xs text-[#63584F] font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {totalMinutes}m
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{recipe.nutrition.calories} kcal</span>
                        <span aria-hidden="true">·</span>
                        <span>{recipe.nutrition.protein}g protein</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans">{recipe.spiceLevel}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F3F2EE] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] text-[#63584F]">Meal Kit (2 persons)</p>
                        <p className="font-mono tabular-nums text-sm font-semibold text-[#1C1510]">
                          {formatINR(kitForTwo)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onAddMealKit(recipe, 2)}
                          title="Add 2-person Meal Kit to cart"
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E7E5DE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>+ Kit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectRecipe(recipe)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Cook &amp; Scale
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
