import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type {
  ActiveView,
  CartItem,
  DayOfWeek,
  MealSlot,
  OrderRecord,
  Recipe,
  UserProfileData,
  WeeklyMealPlan,
} from './types';
import { ALL_RECIPES, LOGO_IMAGE } from './data/recipes';
import { DEFAULT_OWNED_STAPLE_IDS } from './data/pantry';
import { getMealKitPrice } from './utils/scaling';
import {
  fetchAccountState,
  loginAccount,
  logoutAccount,
  registerAccount,
  saveAccountOrder,
  syncKitchenState,
  updateAccountProfile,
} from './services/accountApi';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { UI_TEXT, localizeDay, localizeMealSlot } from './i18n/translations';
import { getLocalizedRecipeMeta } from './i18n/recipeTelugu';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary';
import { Navbar } from './components/Navbar';
import { RecipeBrowser } from './components/RecipeBrowser';
import { RecipeDetailView } from './components/RecipeDetailView';
import { MealPlannerView } from './components/MealPlannerView';
import { GroceryMarketView } from './components/GroceryMarketView';
import { VoiceChefView } from './components/VoiceChefView';
import { LoginPage } from './components/LoginPage';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';

const STORAGE_KEYS = {
  cart: 're_cart_v1',
  mealPlan: 're_meal_plan_v1',
  ownedPantry: 're_owned_pantry_v1',
  orders: 're_orders_v1',
};

const EMPTY_WEEK: WeeklyMealPlan = {
  Monday: {},
  Tuesday: {},
  Wednesday: {},
  Thursday: {},
  Friday: {},
  Saturday: {},
  Sunday: {},
};

const STARTER_TELUGU_WEEK: WeeklyMealPlan = {
  Monday: {
    Breakfast: { recipeId: 'andhra-7-pesarattu', servings: 4 },
    Lunch: { recipeId: 'andhra-17-dosakaya-pappu', servings: 4 },
    Snack: { recipeId: 'andhra-25-allam-pachadi', servings: 4 },
    Dinner: { recipeId: 'andhra-14-bendakaya-fry', servings: 4 },
  },
  Tuesday: {
    Breakfast: { recipeId: 'andhra-12-atukula-upma', servings: 4 },
    Lunch: { recipeId: 'andhra-1-pulihora', servings: 4 },
    Snack: { recipeId: 'telangana-6-sarva-pindi', servings: 4 },
    Dinner: { recipeId: 'telangana-19-vankaya-tomato-kura', servings: 4 },
  },
  Wednesday: {
    Breakfast: { recipeId: 'telangana-10-jonna-rotte', servings: 4 },
    Lunch: { recipeId: 'telangana-20-telangana-pappu', servings: 4 },
    Snack: { recipeId: 'andhra-21-gongura-pachadi', servings: 4 },
    Dinner: { recipeId: 'telangana-13-kodi-kura', servings: 4 },
  },
  Thursday: {
    Breakfast: { recipeId: 'andhra-8-upma-pesarattu', servings: 4 },
    Lunch: { recipeId: 'andhra-18-palakura-pappu', servings: 4 },
    Snack: { recipeId: 'andhra-27-chekkalu', servings: 4 },
    Dinner: { recipeId: 'andhra-15-dondakaya-fry', servings: 4 },
  },
  Friday: {
    Breakfast: { recipeId: 'telangana-11-biyyam-pindi-dosa', servings: 4 },
    Lunch: { recipeId: 'andhra-13-gutti-vankaya', servings: 4 },
    Snack: { recipeId: 'andhra-26-andhra-punugulu', servings: 4 },
    Dinner: { recipeId: 'andhra-5-daddojanam', servings: 4 },
  },
  Saturday: {
    Breakfast: { recipeId: 'andhra-9-minapa-garelu', servings: 4 },
    Lunch: { recipeId: 'telangana-1-bagara-annam', servings: 4 },
    Snack: { recipeId: 'telangana-12-uggani', servings: 4 },
    Dinner: { recipeId: 'andhra-16-aloo-tomato-kura', servings: 4 },
  },
  Sunday: {
    Breakfast: { recipeId: 'andhra-11-dibba-rotti', servings: 4 },
    Lunch: { recipeId: 'telangana-14-natu-kodi-pulusu', servings: 6 },
    Snack: { recipeId: 'andhra-30-pootharekulu', servings: 6 },
    Dinner: { recipeId: 'andhra-4-kobbari-annam', servings: 4 },
  },
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function RecipeExplorerApp() {
  const { lang, isTelugu } = useLanguage();
  const t = UI_TEXT[lang];

  // Server-backed ID + Password Account State (session token held strictly in JS memory)
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbHydrated, setDbHydrated] = useState(false);
  const lastSavedFingerprintRef = useRef<string>('');

  // App Navigation & UI State
  const [activeView, setActiveView] = useState<ActiveView>('recipes');
  const [marketTab, setMarketTab] = useState<'items' | 'kits' | 'orders'>('items');
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [selectedServings, setSelectedServings] = useState<number>(4);
  const [voiceChefRecipe, setVoiceChefRecipe] = useState<Recipe>(ALL_RECIPES[0]);

  const [cart, setCart] = useState<CartItem[]>(() => loadJSON(STORAGE_KEYS.cart, []));
  const [mealPlan, setMealPlan] = useState<WeeklyMealPlan>(() =>
    loadJSON(STORAGE_KEYS.mealPlan, EMPTY_WEEK)
  );
  const [ownedPantryList, setOwnedPantryList] = useState<string[]>(() =>
    loadJSON(STORAGE_KEYS.ownedPantry, DEFAULT_OWNED_STAPLE_IDS)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadJSON(STORAGE_KEYS.orders, [])
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutState, setCheckoutState] = useState<{
    open: boolean;
    items: CartItem[];
    sourceLabel: string;
    isCartCheckout: boolean;
  }>({
    open: false,
    items: [],
    sourceLabel: '',
    isCartCheckout: false,
  });

  const [toast, setToast] = useState<string | null>(null);

  const ownedPantryIds = useMemo(() => new Set(ownedPantryList), [ownedPantryList]);

  const plannedMealsCount = useMemo(() => {
    let count = 0;
    for (const daySlots of Object.values(mealPlan)) {
      count += Object.values(daySlots).filter(Boolean).length;
    }
    return count;
  }, [mealPlan]);

  // Persist local cache for guest sessions
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.mealPlan, JSON.stringify(mealPlan));
    } catch {
      // ignore
    }
  }, [mealPlan]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ownedPantry, JSON.stringify(ownedPantryList));
    } catch {
      // ignore
    }
  }, [ownedPantryList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  // Debounced SQLite sync whenever a signed-in user updates pantry, meal plan, or basket
  useEffect(() => {
    if (!profile || !dbHydrated) return;

    const payload = {
      ownedPantryIds: ownedPantryList,
      mealPlan,
      cart,
    };
    const fingerprint = JSON.stringify(payload);
    if (fingerprint === lastSavedFingerprintRef.current) return;

    const timer = window.setTimeout(() => {
      setIsSyncing(true);
      void syncKitchenState(payload)
        .then(() => {
          lastSavedFingerprintRef.current = fingerprint;
        })
        .catch((err) => {
          console.error('Database sync error:', err);
        })
        .finally(() => {
          setIsSyncing(false);
        });
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [profile, dbHydrated, ownedPantryList, mealPlan, cart]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const hydrateAfterAuth = async (authedProfile: UserProfileData) => {
    setProfile(authedProfile);
    setSelectedServings(authedProfile.defaultServings || 4);
    setGuestMode(true);
    setIsSyncing(true);

    try {
      const state = await fetchAccountState();
      setProfile(state.profile);
      setSelectedServings(state.profile.defaultServings || 4);

      if (state.kitchen) {
        setOwnedPantryList(state.kitchen.ownedPantryIds);
        setMealPlan(state.kitchen.mealPlan);
        setCart(state.kitchen.cart);
        lastSavedFingerprintRef.current = JSON.stringify(state.kitchen);
      } else {
        const initialKitchen = {
          ownedPantryIds: ownedPantryList,
          mealPlan,
          cart,
        };
        await syncKitchenState(initialKitchen);
        lastSavedFingerprintRef.current = JSON.stringify(initialKitchen);
      }

      setOrders(state.orders);
      setDbHydrated(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogin = async (userId: string, password: string) => {
    const authedProfile = await loginAccount({ userId, password });
    await hydrateAfterAuth(authedProfile);
    showToast(
      isTelugu
        ? `తిరిగి స్వాగతం, ${authedProfile.displayName}!`
        : `Welcome back, ${authedProfile.displayName}!`
    );
    setActiveView('recipes');
  };

  const handleRegister = async (userId: string, password: string, displayName: string) => {
    const authedProfile = await registerAccount({ userId, password, displayName });
    await hydrateAfterAuth(authedProfile);
    showToast(
      isTelugu
        ? `ఖాతా @${authedProfile.userId} సృష్టించబడింది!`
        : `Account @${authedProfile.userId} created and synced!`
    );
    setActiveView('recipes');
  };

  const handleSignOut = async () => {
    await logoutAccount();
    setProfile(null);
    setDbHydrated(false);
    setGuestMode(false);
    lastSavedFingerprintRef.current = '';
    setActiveView('account');
    showToast(isTelugu ? 'లాగ్ అవుట్ అయింది' : 'Signed out cleanly');
  };

  const handleContinueAsGuest = () => {
    setGuestMode(true);
    setActiveView('recipes');
  };

  const handleSaveProfile = async (updates: Partial<Omit<UserProfileData, 'userId'>>) => {
    if (!profile) return;
    const updated = await updateAccountProfile(updates);
    setProfile(updated);
    if (typeof updated.defaultServings === 'number') {
      setSelectedServings(updated.defaultServings);
    }
    showToast(isTelugu ? 'ప్రొఫైల్ డేటాబేస్‌లో సేవ్ అయింది' : 'Profile saved to database');
  };

  // Cart Handlers
  const addItemsToCart = (newItems: CartItem[], toastMsg?: string) => {
    setCart((prev) => {
      const next = [...prev];
      for (const incoming of newItems) {
        const idx = next.findIndex((i) => i.key === incoming.key);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + incoming.quantity };
        } else {
          next.push({ ...incoming });
        }
      }
      return next;
    });
    if (toastMsg) showToast(toastMsg);
  };

  const addMealKitToCart = (recipe: Recipe, servings: number) => {
    const kitPrice = getMealKitPrice(recipe, servings);
    const meta = getLocalizedRecipeMeta(recipe, lang);
    const entry: CartItem = {
      key: `kit:${recipe.id}:${servings}`,
      kind: 'meal-kit',
      id: recipe.id,
      name: `${meta.name} ${t.mealKitSuffix}`,
      subtitle: isTelugu
        ? `${servings} మందికి సరిపడా`
        : `${recipe.region} · Serves ${servings} ${servings === 1 ? 'person' : 'persons'}`,
      unitPrice: kitPrice,
      quantity: 1,
      servings,
      region: recipe.region,
      category: recipe.category,
    };
    addItemsToCart(
      [entry],
      isTelugu
        ? `${meta.name} మీల్ కిట్ (${servings} మందికి) కార్ట్‌లో జతచేయబడింది`
        : `Added ${recipe.name} Meal Kit (${servings} ${servings === 1 ? 'person' : 'persons'}) to basket`
    );
  };

  const handleDirectBuyMealKit = (recipe: Recipe, servings: number) => {
    const kitPrice = getMealKitPrice(recipe, servings);
    const meta = getLocalizedRecipeMeta(recipe, lang);
    const entry: CartItem = {
      key: `kit:${recipe.id}:${servings}`,
      kind: 'meal-kit',
      id: recipe.id,
      name: `${meta.name} ${t.mealKitSuffix}`,
      subtitle: isTelugu
        ? `${servings} మందికి సరిపడా`
        : `${recipe.region} · Serves ${servings} ${servings === 1 ? 'person' : 'persons'}`,
      unitPrice: kitPrice,
      quantity: 1,
      servings,
      region: recipe.region,
      category: recipe.category,
    };
    setCheckoutState({
      open: true,
      items: [entry],
      sourceLabel: isTelugu
        ? `నేరుగా కొనుగోలు · ${meta.name} మీల్ కిట్ (${servings} మందికి)`
        : `Direct Purchase · ${recipe.name} Meal Kit (${servings}p)`,
      isCartCheckout: false,
    });
  };

  const handleDirectBuyItems = (items: CartItem[], sourceLabel: string) => {
    if (items.length === 0) return;
    setCheckoutState({
      open: true,
      items,
      sourceLabel: `Direct Purchase · ${sourceLabel}`,
      isCartCheckout: false,
    });
  };

  const handleUpdateCartQuantity = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  // Pantry Ownership Handlers
  const handleToggleOwned = (pantryId: string) => {
    setOwnedPantryList((prev) =>
      prev.includes(pantryId) ? prev.filter((id) => id !== pantryId) : [...prev, pantryId]
    );
  };

  const handleSetOwnedBulk = (ids: string[], owned: boolean) => {
    setOwnedPantryList((prev) => {
      const set = new Set(prev);
      for (const id of ids) {
        if (owned) set.add(id);
        else set.delete(id);
      }
      return Array.from(set);
    });
  };

  // Meal Plan Handlers
  const handleAssignMeal = (
    day: DayOfWeek,
    slot: MealSlot,
    recipeId: string,
    servings: number
  ) => {
    setMealPlan((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [slot]: { recipeId, servings },
      },
    }));
    showToast(
      isTelugu
        ? `${localizeDay(day, lang)} ${localizeMealSlot(slot, lang)} లో సేవ్ అయింది`
        : `Saved to ${day} ${slot}`
    );
  };

  const handleRemoveMeal = (day: DayOfWeek, slot: MealSlot) => {
    setMealPlan((prev) => {
      const nextDay = { ...prev[day] };
      delete nextDay[slot];
      return { ...prev, [day]: nextDay };
    });
  };

  // Navigation Helpers
  const handleSelectRecipe = (recipe: Recipe, servings?: number) => {
    setSelectedRecipe(recipe);
    setSelectedServings(servings ?? profile?.defaultServings ?? recipe.baseServings);
    setVoiceChefRecipe(recipe);
    setActiveView('recipes');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenVoiceChef = (recipe?: Recipe, servings?: number) => {
    if (recipe) setVoiceChefRecipe(recipe);
    if (servings) setSelectedServings(servings);
    setActiveView('voice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeView = (view: ActiveView) => {
    setActiveView(view);
    if (view !== 'recipes') {
      setSelectedRecipe(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Dedicated ID + Password Login Page on first open
  if (!profile && !guestMode) {
    return (
      <LoginPage
        profile={null}
        plannedMealsCount={plannedMealsCount}
        ownedPantryCount={ownedPantryList.length}
        ordersCount={orders.length}
        isSyncing={isSyncing}
        isLandingGate
        onLogin={handleLogin}
        onRegister={handleRegister}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
        onContinueAsGuest={handleContinueAsGuest}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF9] text-[#1C1510]">
      <Navbar
        activeView={activeView}
        onChangeView={handleChangeView}
        cartCount={cartItemCount}
        onOpenCart={() => setCartOpen(true)}
        userDisplayName={profile?.displayName || profile?.userId}
        isSignedIn={Boolean(profile)}
      />

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
        {activeView === 'account' && (
          <LoginPage
            profile={profile}
            plannedMealsCount={plannedMealsCount}
            ownedPantryCount={ownedPantryList.length}
            ordersCount={orders.length}
            isSyncing={isSyncing}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onSignOut={handleSignOut}
            onSaveProfile={handleSaveProfile}
            onContinueAsGuest={() => handleChangeView('recipes')}
            onNavigate={(view) => {
              if (view === 'market') setMarketTab('orders');
              handleChangeView(view);
            }}
          />
        )}

        {activeView === 'recipes' && !selectedRecipe && (
          <RecipeBrowser
            onSelectRecipe={(r) => handleSelectRecipe(r)}
            onAddMealKit={addMealKitToCart}
            onOpenVoiceChef={(r) => handleOpenVoiceChef(r)}
          />
        )}

        {activeView === 'recipes' && selectedRecipe && (
          <RecipeDetailView
            recipe={selectedRecipe}
            servings={selectedServings}
            onChangeServings={setSelectedServings}
            ownedPantryIds={ownedPantryIds}
            onToggleOwned={handleToggleOwned}
            onSetOwnedBulk={handleSetOwnedBulk}
            onAddMealKit={addMealKitToCart}
            onDirectBuyMealKit={handleDirectBuyMealKit}
            onAddIngredientItems={addItemsToCart}
            onDirectBuyItems={handleDirectBuyItems}
            onAddToMealPlan={handleAssignMeal}
            onAskChef={(r, s) => handleOpenVoiceChef(r, s)}
            onBack={() => setSelectedRecipe(null)}
          />
        )}

        {activeView === 'planner' && (
          <MealPlannerView
            mealPlan={mealPlan}
            ownedPantryIds={ownedPantryIds}
            onToggleOwned={handleToggleOwned}
            onAssignMeal={handleAssignMeal}
            onRemoveMeal={handleRemoveMeal}
            onLoadStarterWeek={() => {
              setMealPlan(STARTER_TELUGU_WEEK);
              showToast('Loaded curated Andhra & Telangana week');
            }}
            onClearWeek={() => {
              setMealPlan(EMPTY_WEEK);
              showToast('Cleared weekly meal plan');
            }}
            onOpenRecipe={(r, s) => handleSelectRecipe(r, s)}
            onAddItemsToCart={addItemsToCart}
            onDirectBuyItems={handleDirectBuyItems}
          />
        )}

        {activeView === 'market' && (
          <GroceryMarketView
            activeTab={marketTab}
            onChangeTab={setMarketTab}
            ownedPantryIds={ownedPantryIds}
            orders={orders}
            onToggleOwned={handleToggleOwned}
            onAddItemsToCart={addItemsToCart}
            onDirectBuyItems={handleDirectBuyItems}
            onOpenRecipe={(r, s) => handleSelectRecipe(r, s)}
          />
        )}

        {activeView === 'voice' && (
          <VoiceChefView
            selectedRecipe={voiceChefRecipe}
            servings={selectedServings}
            ownedPantryIds={ownedPantryIds}
            onSelectRecipe={(r) => {
              setVoiceChefRecipe(r);
              setSelectedServings(profile?.defaultServings ?? r.baseServings);
            }}
            onChangeServings={setSelectedServings}
            onOpenRecipeDetail={(r, s) => handleSelectRecipe(r, s)}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5E2DC] bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#63584F]">
          <div className="flex items-center gap-3">
            <img
              src={LOGO_IMAGE}
              alt="Recipe Explorer"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#E5E2DC]"
            />
            <div>
              <p className="font-display font-semibold text-[#1C1510]">{t.brandName}</p>
              <p>{t.brandTagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => handleChangeView('recipes')}
              className="hover:text-[#1C1510] cursor-pointer"
            >
              {t.footer60Recipes}
            </button>
            <button
              type="button"
              onClick={() => handleChangeView('planner')}
              className="hover:text-[#1C1510] cursor-pointer"
            >
              {t.navPlanner}
            </button>
            <button
              type="button"
              onClick={() => handleChangeView('market')}
              className="hover:text-[#1C1510] cursor-pointer"
            >
              {t.footerPantryKits}
            </button>
            <button
              type="button"
              onClick={() => handleChangeView('voice')}
              className="hover:text-[#1C1510] cursor-pointer"
            >
              {t.navBot}
            </button>
            <button
              type="button"
              onClick={() => handleChangeView('account')}
              className="hover:text-[#1C1510] cursor-pointer"
            >
              {profile ? `@${profile.userId}` : t.navSignIn}
            </button>
          </div>
        </div>
      </footer>

      {/* Slide-Over Shopping Bag */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutState({
            open: true,
            items: cart,
            sourceLabel: `Basket Checkout · ${cartItemCount} ${cartItemCount === 1 ? 'item' : 'items'}`,
            isCartCheckout: true,
          });
        }}
      />

      {/* Realistic Doorstep Payment Checkout Modal */}
      <CheckoutModal
        open={checkoutState.open}
        items={checkoutState.items}
        sourceLabel={checkoutState.sourceLabel}
        defaultCustomer={
          profile
            ? {
                name: profile.displayName,
                phone: profile.defaultPhone,
                address: profile.defaultAddress,
                city: profile.defaultCity,
                pincode: profile.defaultPincode,
              }
            : undefined
        }
        onClose={() => setCheckoutState((prev) => ({ ...prev, open: false }))}
        onOrderComplete={(newOrder) => {
          setOrders((prev) => [newOrder, ...prev]);
          if (checkoutState.isCartCheckout) {
            setCart([]);
          }
          showToast(
            lang === 'te'
              ? `ఆర్డర్ ${newOrder.orderId} విజయవంతంగా ప్లేస్ చేయబడింది!`
              : `Order ${newOrder.orderId} placed successfully!`
          );
          if (profile) {
            void saveAccountOrder(newOrder).catch((err) => {
              console.error('Failed to persist order to database:', err);
            });
          }
        }}
        onViewOrderHistory={() => {
          setMarketTab('orders');
          setActiveView('market');
        }}
      />

      {/* Subtle Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#1C1510] text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 border border-white/10"
        >
          <Check className="w-4 h-4 text-[#68D391] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <LanguageProvider>
        <RecipeExplorerApp />
      </LanguageProvider>
    </FirebaseErrorBoundary>
  );
}
