import { useMemo, useState } from 'react';
import {
  Check,
  Package,
  Receipt,
  Search,
  ShoppingBag,
  Zap,
} from 'lucide-react';
import type {
  CartItem,
  OrderRecord,
  PantryAisle,
  Recipe,
  Region,
} from '../types';
import { PANTRY_ITEMS } from '../data/pantry';
import { ALL_RECIPES, getRecipeImage } from '../data/recipes';
import { formatINR, getMealKitPrice } from '../utils/scaling';

interface GroceryMarketViewProps {
  activeTab: 'items' | 'kits' | 'orders';
  onChangeTab: (tab: 'items' | 'kits' | 'orders') => void;
  ownedPantryIds: Set<string>;
  orders: OrderRecord[];
  onToggleOwned: (pantryId: string) => void;
  onAddItemsToCart: (items: CartItem[], toastMsg?: string) => void;
  onDirectBuyItems: (items: CartItem[], sourceLabel: string) => void;
  onOpenRecipe: (recipe: Recipe, servings?: number) => void;
}

const AISLES: Array<'All' | PantryAisle> = [
  'All',
  'Fresh Produce',
  'Grains & Dals',
  'Spices & Tempering',
  'Meat & Dairy',
  'Oils & Sweeteners',
];

export function GroceryMarketView({
  activeTab: tab,
  onChangeTab: setTab,
  ownedPantryIds,
  orders,
  onToggleOwned,
  onAddItemsToCart,
  onDirectBuyItems,
  onOpenRecipe,
}: GroceryMarketViewProps) {
  const [search, setSearch] = useState('');
  const [aisle, setAisle] = useState<'All' | PantryAisle>('All');
  const [kitRegion, setKitRegion] = useState<'All' | Region>('All');
  const [kitServings, setKitServings] = useState(4);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PANTRY_ITEMS.filter((item) => {
      if (aisle !== 'All' && item.aisle !== aisle) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.originNote.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, aisle]);

  const filteredKits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_RECIPES.filter((r) => {
      if (kitRegion !== 'All' && r.region !== kitRegion) return false;
      if (
        q &&
        !r.name.toLowerCase().includes(q) &&
        !(r.subtitle || '').toLowerCase().includes(q) &&
        !r.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, kitRegion]);

  return (
    <div className="space-y-8">
      {/* Market Header & Segmented View Switcher */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#1C1510]">
              Fresh Pantry &amp; Doorstep Meal Kits
            </h1>
            <p className="text-sm text-[#63584F] mt-1">
              Shop authentic Andhra &amp; Telangana individual ingredients or pre-portioned meal
              kits—delivered fresh to your door in 60–90 minutes.
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-[#F3F2EE] rounded-lg shrink-0 self-start">
            <button
              type="button"
              onClick={() => setTab('items')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'items'
                  ? 'bg-white text-[#1C1510] shadow-xs'
                  : 'text-[#63584F] hover:text-[#1C1510]'
              }`}
            >
              Individual Items ({PANTRY_ITEMS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('kits')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'kits'
                  ? 'bg-white text-[#1C1510] shadow-xs'
                  : 'text-[#63584F] hover:text-[#1C1510]'
              }`}
            >
              Full Meal Kits (60)
            </button>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'orders'
                  ? 'bg-white text-[#1C1510] shadow-xs'
                  : 'text-[#63584F] hover:text-[#1C1510]'
              }`}
            >
              Orders ({orders.length})
            </button>
          </div>
        </div>

        {tab !== 'orders' && (
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between pt-3 border-t border-[#E5E2DC]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#63584F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  tab === 'items'
                    ? 'Search individual items (e.g. Gongura, Guntur Chilli, Natu Kodi, Jaggery)...'
                    : 'Search ready-to-cook meal kits...'
                }
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14] focus:bg-white"
              />
            </div>

            {tab === 'items' ? (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {AISLES.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAisle(a)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      aisle === a
                        ? 'bg-[#C84B14] text-white font-semibold'
                        : 'bg-[#F3F2EE] text-[#63584F] hover:text-[#1C1510]'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center p-1 bg-[#F3F2EE] rounded-lg">
                  {(['All', 'Andhra', 'Telangana'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setKitRegion(r)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        kitRegion === r
                          ? 'bg-white text-[#1C1510] font-semibold shadow-xs'
                          : 'text-[#63584F]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs">
                  <span className="text-[#63584F] font-medium">Pack for:</span>
                  {[2, 4, 6, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setKitServings(n)}
                      className={`px-2.5 py-1.5 font-mono tabular-nums font-semibold rounded-md transition-colors cursor-pointer ${
                        kitServings === n
                          ? 'bg-[#1C1510] text-white'
                          : 'bg-[#F3F2EE] text-[#1C1510] hover:bg-[#E5E2DC]'
                      }`}
                    >
                      {n}p
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Individual Pantry & Fresh Items Grid */}
      {tab === 'items' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const owned = ownedPantryIds.has(item.id);
            const cartEntry: CartItem = {
              key: `ing:${item.id}`,
              kind: 'ingredient',
              id: item.id,
              name: item.name,
              subtitle: `${item.packSize} · ${item.aisle}`,
              unitPrice: item.price,
              quantity: 1,
              aisle: item.aisle,
            };

            return (
              <article
                key={item.id}
                className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#CFCAC2] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#63584F]">
                    <span>{item.aisle}</span>
                    <button
                      type="button"
                      onClick={() => onToggleOwned(item.id)}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${
                        owned ? 'text-[#2E5E36]' : 'text-[#8A7E74] hover:text-[#1C1510]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{owned ? 'In Kitchen' : 'Mark Owned'}</span>
                    </button>
                  </div>

                  <h3 className="font-display text-lg font-semibold text-[#1C1510] leading-snug">
                    {item.name}
                  </h3>
                  <p className="text-xs text-[#63584F]">
                    {item.originNote} · <span className="font-mono">{item.packSize}</span>
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F3F2EE] flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-lg font-semibold text-[#1C1510]">
                    {formatINR(item.price)}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onAddItemsToCart([cartEntry], `Added ${item.name} to cart`)
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-lg transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>+ Cart</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDirectBuyItems([cartEntry], item.name)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Buy Now</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Pre-Portioned Meal Kits Grid */}
      {tab === 'kits' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredKits.map((recipe) => {
            const kitPrice = getMealKitPrice(recipe, kitServings);
            const kitEntry: CartItem = {
              key: `kit:${recipe.id}:${kitServings}`,
              kind: 'meal-kit',
              id: recipe.id,
              name: `${recipe.name} Meal Kit`,
              subtitle: `${recipe.region} · Serves ${kitServings} persons`,
              unitPrice: kitPrice,
              quantity: 1,
              servings: kitServings,
              region: recipe.region,
              category: recipe.category,
            };

            return (
              <article
                key={recipe.id}
                className="bg-white border border-[#E5E2DC] rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
              >
                <div className="aspect-[4/3] w-full bg-[#F3F2EE]">
                  <img
                    src={getRecipeImage(recipe)}
                    alt={`${recipe.name} Meal Kit`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#63584F]">
                      {recipe.region} · {recipe.category} ·{' '}
                      <span className="font-mono tabular-nums">
                        {recipe.ingredients.length} pre-measured items
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenRecipe(recipe, kitServings)}
                      className="block text-left font-display text-lg font-semibold text-[#1C1510] hover:text-[#C84B14] transition-colors cursor-pointer"
                    >
                      {recipe.name} Meal Kit
                    </button>
                    <p className="text-xs text-[#63584F]">
                      Portioned for <strong className="text-[#1C1510]">{kitServings} persons</strong>{' '}
                      · Includes fresh produce, spice blend &amp; printed card.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#F3F2EE] flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono tabular-nums text-lg font-semibold text-[#1C1510]">
                        {formatINR(kitPrice)}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] text-[#2E5E36]">
                        {formatINR(Math.round(kitPrice / kitServings))}/person
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onAddItemsToCart(
                            [kitEntry],
                            `Added ${recipe.name} Kit (${kitServings}p) to cart`
                          )
                        }
                        className="px-3 py-2 text-xs font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-lg transition-colors cursor-pointer"
                      >
                        + Cart
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDirectBuyItems([kitEntry], `${recipe.name} Meal Kit (${kitServings}p)`)
                        }
                        className="px-3 py-2 text-xs font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors cursor-pointer"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirmed Doorstep Orders History */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-[#E5E2DC] rounded-2xl p-12 text-center space-y-3">
              <Package className="w-8 h-8 text-[#63584F] mx-auto" />
              <h2 className="font-display text-xl font-semibold text-[#1C1510]">
                No doorstep orders yet
              </h2>
              <p className="text-sm text-[#63584F] max-w-md mx-auto">
                Order individual missing ingredients or full pre-portioned meal kits and your
                confirmed receipts will appear here.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.orderId}
                className="bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5E2DC]">
                  <div>
                    <div className="flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-[#2E5E36]" />
                      <h3 className="font-mono tabular-nums text-base font-semibold text-[#1C1510]">
                        Order {order.orderId}
                      </h3>
                    </div>
                    <p className="text-xs text-[#63584F] mt-1">
                      {new Date(order.createdAt).toLocaleString('en-IN')} · Ref:{' '}
                      <span className="font-mono">{order.transactionRef}</span>
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-semibold text-[#2E5E36]">{order.status}</p>
                    <p className="text-xs text-[#63584F] mt-0.5">{order.deliverySlot}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-sm">
                  <div className="md:col-span-7 space-y-2">
                    {order.items.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-baseline justify-between gap-2 text-xs"
                      >
                        <span className="text-[#1C1510] font-medium">
                          {item.quantity} × {item.name}
                          <span className="text-[#63584F] font-normal ml-1.5">
                            ({item.subtitle})
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-[#1C1510]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="md:col-span-5 bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-4 space-y-1.5 text-xs">
                    <p className="font-semibold text-[#1C1510]">{order.customer.name}</p>
                    <p className="text-[#63584F]">
                      {order.customer.address}, {order.customer.city} – {order.customer.pincode}
                    </p>
                    <p className="text-[#63584F] font-mono">Phone: {order.customer.phone}</p>
                    <div className="pt-2 mt-2 border-t border-[#E5E2DC] flex items-center justify-between">
                      <span className="text-[#63584F]">{order.paymentSummary}</span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#1C1510]">
                        {formatINR(order.total)}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
