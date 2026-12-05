import { ShoppingBag, User as UserIcon } from 'lucide-react';
import type { ActiveView } from '../types';
import { LOGO_IMAGE } from '../data/recipes';

interface NavbarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  cartCount: number;
  onOpenCart: () => void;
  userDisplayName?: string | null;
  isSignedIn: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'recipes', label: 'Recipes' },
  { id: 'planner', label: 'Meal Planner' },
  { id: 'market', label: 'Grocery & Kits' },
  { id: 'voice', label: 'Recipe Bot' },
];

export function Navbar({
  activeView,
  onChangeView,
  cartCount,
  onOpenCart,
  userDisplayName,
  isSignedIn,
}: NavbarProps) {
  const firstName = (userDisplayName || 'Account').trim().split(/\s+/)[0];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5E2DC]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand lockup */}
        <button
          type="button"
          onClick={() => onChangeView('recipes')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B14] rounded-md cursor-pointer"
        >
          <img
            src={LOGO_IMAGE}
            alt="Recipe Explorer emblem"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-[#E5E2DC] shrink-0"
          />
          <span className="font-display text-lg font-semibold tracking-tight text-[#1C1510] whitespace-nowrap">
            Recipe Explorer
          </span>
        </button>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B14] cursor-pointer ${
                  isActive
                    ? 'text-[#1C1510] font-semibold'
                    : 'text-[#63584F] hover:text-[#1C1510]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#C84B14]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Account / Sign In + Cart */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeView('account')}
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'account'
                ? 'bg-[#1C1510] text-white border-[#1C1510]'
                : 'bg-[#FAFAF9] hover:bg-[#F3F2EE] text-[#1C1510] border-[#E5E2DC]'
            }`}
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span>{isSignedIn ? firstName : 'Sign In'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B14] cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Cart</span>
            <span className="font-mono tabular-nums text-xs bg-white/20 px-1.5 py-0.5 rounded">
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile single-row scrollable sub-nav */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1 px-4 pb-2 overflow-x-auto border-t border-[#F3F2EE]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-[#F3F2EE] text-[#1C1510] font-semibold'
                  : 'text-[#63584F]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
