import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  Database,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Package,
  Save,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  Users,
} from 'lucide-react';
import type { ActiveView, UserProfileData } from '../types';
import { HERO_IMAGE, LOGO_IMAGE } from '../data/recipes';
import { useLanguage } from '../context/LanguageContext';
import { UI_TEXT } from '../i18n/translations';
import { LanguageToggle } from './LanguageToggle';

interface LoginPageProps {
  profile: UserProfileData | null;
  plannedMealsCount: number;
  ownedPantryCount: number;
  ordersCount: number;
  isSyncing: boolean;
  isLandingGate?: boolean;
  onLogin: (userId: string, password: string) => Promise<void>;
  onRegister: (userId: string, password: string, displayName: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (updates: Partial<Omit<UserProfileData, 'userId'>>) => Promise<void>;
  onContinueAsGuest?: () => void;
  onNavigate?: (view: ActiveView) => void;
}

export function LoginPage({
  profile,
  plannedMealsCount,
  ownedPantryCount,
  ordersCount,
  isSyncing,
  isLandingGate = false,
  onLogin,
  onRegister,
  onSignOut,
  onSaveProfile,
  onContinueAsGuest,
  onNavigate,
}: LoginPageProps) {
  const { lang, isTelugu } = useLanguage();
  const t = UI_TEXT[lang];

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [userIdInput, setUserIdInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Account profile form fields
  const [displayName, setDisplayName] = useState('');
  const [defaultServings, setDefaultServings] = useState(4);
  const [defaultPhone, setDefaultPhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [defaultCity, setDefaultCity] = useState('Hyderabad');
  const [defaultPincode, setDefaultPincode] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setDefaultServings(profile.defaultServings || 4);
    setDefaultPhone(profile.defaultPhone || '');
    setDefaultAddress(profile.defaultAddress || '');
    setDefaultCity(profile.defaultCity || 'Hyderabad');
    setDefaultPincode(profile.defaultPincode || '');
  }, [profile]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const trimmedId = userIdInput.trim();
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(trimmedId)) {
      setAuthError(
        isTelugu
          ? 'యూజర్ ID 3–32 అక్షరాలుగా ఉండాలి (ఇంగ్లీష్ అక్షరాలు, అంకెలు, ., _, -).'
          : 'User ID must be 3–32 characters (letters, numbers, dot, underscore, or hyphen).'
      );
      return;
    }
    if (passwordInput.length < 4) {
      setAuthError(
        isTelugu
          ? 'పాస్‌వర్డ్ కనీసం 4 అక్షరాలు ఉండాలి.'
          : 'Password must be at least 4 characters.'
      );
      return;
    }

    if (authTab === 'register') {
      if (passwordInput !== confirmPasswordInput) {
        setAuthError(isTelugu ? 'పాస్‌వర్డ్‌లు సరిపోలలేదు.' : 'Passwords do not match.');
        return;
      }
    }

    setSubmittingAuth(true);
    try {
      if (authTab === 'login') {
        await onLogin(trimmedId, passwordInput);
      } else {
        await onRegister(trimmedId, passwordInput, displayNameInput.trim() || trimmedId);
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : isTelugu
            ? 'ఇప్పుడు లాగిన్ చేయడం సాధ్యం కాలేదు.'
            : 'Unable to sign in right now.'
      );
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setProfileError(isTelugu ? 'దయచేసి మీ పేరు నమోదు చేయండి.' : 'Please enter your name.');
      return;
    }
    setSavingProfile(true);
    try {
      await onSaveProfile({
        displayName: trimmedName.slice(0, 100),
        defaultServings: Math.max(1, Math.min(24, Number(defaultServings) || 4)),
        defaultPhone: defaultPhone.trim().slice(0, 24),
        defaultAddress: defaultAddress.trim().slice(0, 240),
        defaultCity: defaultCity.trim().slice(0, 80),
        defaultPincode: defaultPincode.trim().slice(0, 12),
      });
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 3000);
    } catch {
      setProfileError(
        isTelugu
          ? 'ప్రొఫైల్ సేవ్ కాలేదు. మళ్ళీ ప్రయత్నించండి.'
          : 'Could not save profile changes. Please try again.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // ==================== SIGNED-OUT ID & PASSWORD LOGIN PAGE ====================
  if (!profile) {
    return (
      <div
        className={
          isLandingGate
            ? 'min-h-screen bg-[#FAFAF9] flex items-center justify-center p-4 sm:p-6'
            : 'py-2'
        }
      >
        <div className="w-full max-w-[1040px] mx-auto bg-white border border-[#E5E2DC] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Editorial Visual Column */}
          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[600px] bg-[#1C1510] text-white flex flex-col justify-between p-7 sm:p-9">
            <img
              src={HERO_IMAGE}
              alt="Authentic Andhra and Telangana feast"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-50"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#1C1510] via-[#1C1510]/65 to-[#1C1510]/35"
            />

            <div className="relative z-10 flex items-center gap-3">
              <img
                src={LOGO_IMAGE}
                alt="Recipe Explorer"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border-2 border-white/80"
              />
              <div>
                <p className="font-display text-lg font-semibold leading-tight text-white">
                  {t.brandName}
                </p>
                <p className="text-xs text-[#E5DDD5]">{t.loginKitchenSub}</p>
              </div>
            </div>

            <div className="relative z-10 space-y-5 mt-8">
              <div className="space-y-2">
                <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-[1.16] [text-wrap:balance]">
                  {t.loginHeroTitle}
                </h1>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15 text-xs">
                <div className="flex items-start gap-2">
                  <CalendarDays className="w-4 h-4 text-[#FBD38D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">{t.loginFeature1Title}</p>
                    <p className="text-[#D5C9BE]">{t.loginFeature1Sub}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Package className="w-4 h-4 text-[#FBD38D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">{t.loginFeature2Title}</p>
                    <p className="text-[#D5C9BE]">{t.loginFeature2Sub}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#FBD38D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">{t.loginFeature3Title}</p>
                    <p className="text-[#D5C9BE]">{t.loginFeature3Sub}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <ChefHat className="w-4 h-4 text-[#FBD38D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-white">{t.loginFeature4Title}</p>
                    <p className="text-[#D5C9BE]">{t.loginFeature4Sub}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right ID + Password Auth Column */}
          <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center space-y-6">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C84B14]">
                  {t.kitchenAccountLabel}
                </p>
                <LanguageToggle compact />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1510]">
                {authTab === 'login' ? t.signInWithIdTitle : t.createAccountTitle}
              </h2>
              <p className="text-sm text-[#63584F]">
                {authTab === 'login' ? t.signInSub : t.registerSub}
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 bg-[#F3F2EE] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setAuthError(null);
                }}
                className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  authTab === 'login'
                    ? 'bg-white text-[#1C1510] shadow-xs'
                    : 'text-[#63584F] hover:text-[#1C1510]'
                }`}
              >
                {t.tabSignIn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setAuthError(null);
                }}
                className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  authTab === 'register'
                    ? 'bg-white text-[#1C1510] shadow-xs'
                    : 'text-[#63584F] hover:text-[#1C1510]'
                }`}
              >
                {t.tabCreateAccount}
              </button>
            </div>

            {authError && (
              <div className="rounded-xl bg-[#FDF1EC] border border-[#C84B14]/25 px-4 py-3 text-xs text-[#9C350B] font-medium">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#63584F] mb-1">
                  {t.userIdLabel}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#8A7E74] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    maxLength={32}
                    placeholder="e.g. chandra_kitchen"
                    value={userIdInput}
                    onChange={(e) => setUserIdInput(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl text-[#1C1510] placeholder:text-[#8A7E74] focus:outline-none focus:border-[#C84B14] focus:bg-white"
                  />
                </div>
              </div>

              {authTab === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#63584F] mb-1">
                    {t.displayNameOptLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder={isTelugu ? 'ఉదా: చంద్ర మోహన్' : 'e.g. Chandra Mohan'}
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl text-[#1C1510] placeholder:text-[#8A7E74] focus:outline-none focus:border-[#C84B14] focus:bg-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#63584F] mb-1">
                  {t.passwordLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8A7E74] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                    maxLength={100}
                    placeholder={t.passwordPlaceholder}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl text-[#1C1510] placeholder:text-[#8A7E74] focus:outline-none focus:border-[#C84B14] focus:bg-white"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7E74] hover:text-[#1C1510] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authTab === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#63584F] mb-1">
                    {t.confirmPasswordLabel}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8A7E74] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      maxLength={100}
                      placeholder={t.reenterPasswordPlaceholder}
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl text-[#1C1510] placeholder:text-[#8A7E74] focus:outline-none focus:border-[#C84B14] focus:bg-white"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submittingAuth}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {submittingAuth ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{authTab === 'login' ? t.signingInBtn : t.creatingAccountBtn}</span>
                  </>
                ) : (
                  <span>{authTab === 'login' ? t.tabSignIn : t.createAccountStartBtn}</span>
                )}
              </button>
            </form>

            {onContinueAsGuest && (
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-xl transition-colors cursor-pointer"
              >
                <span>{t.exploreGuestBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <div className="pt-3 border-t border-[#E5E2DC] space-y-2 text-xs text-[#63584F]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2E5E36] shrink-0" />
                <span>{t.saltedHashedNote}</span>
              </div>
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#2E5E36] shrink-0" />
                <span>{t.sqliteDbNote}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SIGNED-IN ACCOUNT & DATABASE PROFILE PAGE ====================
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#1C1510] text-white font-display text-xl font-semibold flex items-center justify-center">
            {(profile.displayName || profile.userId).charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1510]">
              {profile.displayName}
            </h1>
            <p className="text-sm font-mono text-[#63584F]">@{profile.userId}</p>
            <div className="flex items-center gap-2 mt-1 text-xs text-[#2E5E36] font-medium">
              {isSyncing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t.savingToDb}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t.connectedToDb}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-xl transition-colors cursor-pointer self-start sm:self-center"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.signOutBtn}</span>
        </button>
      </div>

      {/* Synced Database Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate?.('planner')}
          className="bg-white border border-[#E5E2DC] hover:border-[#C84B14] rounded-2xl p-5 text-left transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[#63584F]">{t.savedWeeklyMealPlan}</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#1C1510] mt-1">
            {plannedMealsCount}
          </p>
          <p className="text-xs text-[#C84B14] font-semibold mt-2">{t.openMealPlannerArrow}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('recipes')}
          className="bg-white border border-[#E5E2DC] hover:border-[#C84B14] rounded-2xl p-5 text-left transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[#63584F]">{t.pantryItemsChecked}</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#1C1510] mt-1">
            {ownedPantryCount}
          </p>
          <p className="text-xs text-[#C84B14] font-semibold mt-2">{t.browse60Arrow}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('market')}
          className="bg-white border border-[#E5E2DC] hover:border-[#C84B14] rounded-2xl p-5 text-left transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[#63584F]">{t.savedDoorstepOrders}</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#1C1510] mt-1">
            {ordersCount}
          </p>
          <p className="text-xs text-[#C84B14] font-semibold mt-2">{t.viewOrdersMarketArrow}</p>
        </button>
      </div>

      {/* Editable Kitchen & Delivery Profile Form */}
      <form
        onSubmit={handleSubmitProfile}
        className="bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-5"
      >
        <div className="border-b border-[#E5E2DC] pb-3">
          <h2 className="font-display text-xl font-semibold text-[#1C1510]">
            {t.profileFormTitle}
          </h2>
          <p className="text-xs text-[#63584F] mt-0.5">{t.profileFormSub}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#63584F] mb-1">
              {t.displayNameLabel}
            </label>
            <input
              type="text"
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#63584F] mb-1">
              {t.defaultServingsLabel}
            </label>
            <div className="relative">
              <Users className="w-4 h-4 text-[#8A7E74] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={1}
                max={24}
                value={defaultServings}
                onChange={(e) =>
                  setDefaultServings(Math.max(1, Math.min(24, Number(e.target.value) || 1)))
                }
                className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#63584F] mb-1">
              {t.mobileNumberLabel}
            </label>
            <input
              type="tel"
              maxLength={24}
              placeholder="+91 98480 12345"
              value={defaultPhone}
              onChange={(e) => setDefaultPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#63584F] mb-1">{t.cityLabel}</label>
            <input
              type="text"
              maxLength={80}
              placeholder={
                isTelugu ? 'హైదరాబాద్ / విజయవాడ / విశాఖపట్నం' : 'Hyderabad / Vijayawada / Visakhapatnam'
              }
              value={defaultCity}
              onChange={(e) => setDefaultCity(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14] focus:bg-white"
            />
          </div>

          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#63584F] mb-1">
                {t.doorstepAddressLabel}
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#8A7E74] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={240}
                  placeholder={
                    isTelugu ? 'ఇంటి నంబర్, వీధి, ల్యాండ్‌మార్క్' : 'House / Flat No, Street, Landmark'
                  }
                  value={defaultAddress}
                  onChange={(e) => setDefaultAddress(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#63584F] mb-1">
                {t.pinCodeLabel}
              </label>
              <input
                type="text"
                maxLength={12}
                placeholder="500033"
                value={defaultPincode}
                onChange={(e) => setDefaultPincode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg text-[#1C1510] focus:outline-none focus:border-[#C84B14] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {profileError && <p className="text-xs font-medium text-[#C84B14]">{profileError}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-[#2E5E36] font-medium flex items-center gap-1.5">
            {profileSaved && (
              <>
                <Check className="w-4 h-4" />
                <span>{t.savedToDbMsg}</span>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            {savingProfile ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.savingWord}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{t.saveProfileBtn}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
