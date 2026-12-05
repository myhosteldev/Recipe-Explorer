import { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  Smartphone,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CartItem,
  DeliverySlot,
  OrderRecord,
  PaymentMethodType,
} from '../types';
import { formatINR } from '../utils/scaling';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  sourceLabel: string;
  defaultCustomer?: {
    name?: string;
    phone?: string;
    address?: string;
    city?: string;
    pincode?: string;
  };
  onClose: () => void;
  onOrderComplete: (order: OrderRecord) => void;
  onViewOrderHistory: () => void;
}

const FREE_DELIVERY_THRESHOLD = 499;
const DELIVERY_FEE = 35;

const DELIVERY_SLOTS: DeliverySlot[] = [
  'Express (60–90 mins)',
  'Tomorrow Morning (7:00 – 10:00 AM)',
  'Tomorrow Evening (5:00 – 8:00 PM)',
];

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'];
const BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Union Bank of India',
];

function detectCardBrand(digits: string): 'Visa' | 'Mastercard' | 'RuPay' | 'Card' {
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  return 'Card';
}

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

export function CheckoutModal({
  open,
  items,
  sourceLabel,
  defaultCustomer,
  onClose,
  onOrderComplete,
  onViewOrderHistory,
}: CheckoutModalProps) {
  const [step, setStep] = useState<'address' | 'payment' | 'processing' | 'confirmed'>('address');
  const [processingMessage, setProcessingMessage] = useState('Authorizing payment securely…');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Customer delivery fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Hyderabad, Telangana');
  const [pincode, setPincode] = useState('500081');
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>('Express (60–90 mins)');

  // Payment fields
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('upi');
  const [upiApp, setUpiApp] = useState('Google Pay');
  const [upiId, setUpiId] = useState('');
  const [upiVerified, setUpiVerified] = useState(false);

  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');

  const [selectedBank, setSelectedBank] = useState('HDFC Bank');

  useEffect(() => {
    if (open) {
      setStep('address');
      setError(null);
      setConfirmedOrder(null);
      setUpiVerified(false);
      if (defaultCustomer) {
        if (defaultCustomer.name && !name) setName(defaultCustomer.name);
        if (defaultCustomer.phone && !phone) setPhone(defaultCustomer.phone);
        if (defaultCustomer.address && !address) setAddress(defaultCustomer.address);
        if (defaultCustomer.city) setCity(defaultCustomer.city);
        if (defaultCustomer.pincode) setPincode(defaultCustomer.pincode);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultCustomer]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const tax = Math.round(subtotal * 0.05);
  const total = subtotal + deliveryFee + tax;

  const cardDigits = cardNumber.replace(/\D/g, '');
  const cardBrand = detectCardBrand(cardDigits);

  const validateAddressAndContinue = () => {
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter the recipient’s full name.');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number for delivery updates.');
      return;
    }
    if (address.trim().length < 6) {
      setError('Please enter your house/flat number and street address.');
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      setError('Please enter a valid 6-digit PIN code.');
      return;
    }
    if (!cardName.trim()) {
      setCardName(name.trim());
    }
    setStep('payment');
  };

  const handleVerifyUpi = () => {
    setError(null);
    const trimmed = upiId.trim();
    if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(trimmed)) {
      setError('Please enter a valid UPI ID (for example, yourname@okaxis or 9876543210@ybl).');
      setUpiVerified(false);
      return;
    }
    setUpiVerified(true);
  };

  const handleCompletePayment = () => {
    setError(null);

    let paymentSummary = '';

    if (paymentMethod === 'upi') {
      const trimmed = upiId.trim();
      if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(trimmed)) {
        setError('Please enter a valid UPI ID (such as name@okhdfcbank or phone@ybl).');
        return;
      }
      paymentSummary = `Paid via ${upiApp} (${trimmed})`;
    } else if (paymentMethod === 'card') {
      if (cardDigits.length < 16) {
        setError('Please enter a complete 16-digit credit or debit card number.');
        return;
      }
      const [mmStr, yyStr] = cardExpiry.split('/');
      const mm = Number(mmStr);
      if (!mmStr || !yyStr || mm < 1 || mm > 12 || yyStr.length !== 2) {
        setError('Please enter a valid card expiry date in MM/YY format.');
        return;
      }
      if (cardCvv.replace(/\D/g, '').length < 3) {
        setError('Please enter the 3-digit CVV security code.');
        return;
      }
      if (cardName.trim().length < 2) {
        setError('Please enter the name printed on the card.');
        return;
      }
      paymentSummary = `Paid via ${cardBrand} •••• ${cardDigits.slice(-4)}`;
    } else if (paymentMethod === 'netbanking') {
      paymentSummary = `Paid via ${selectedBank} Net Banking`;
    } else {
      paymentSummary = 'Cash / UPI on Delivery';
    }

    setStep('processing');
    setProcessingMessage(
      paymentMethod === 'cod'
        ? 'Confirming order with kitchen & local dispatch…'
        : 'Authorizing payment securely with your bank…'
    );

    window.setTimeout(() => {
      setProcessingMessage('Packing order & assigning doorstep courier…');
    }, 800);

    window.setTimeout(() => {
      const orderNum = Math.floor(100000 + Math.random() * 900000);
      const txnNum = Math.floor(1000000000 + Math.random() * 9000000000);
      const newOrder: OrderRecord = {
        orderId: `RE-${orderNum}`,
        transactionRef: paymentMethod === 'cod' ? `COD${txnNum.toString().slice(0, 8)}` : `TXN${txnNum}`,
        createdAt: new Date().toISOString(),
        items: items.map((i) => ({ ...i })),
        subtotal,
        deliveryFee,
        tax,
        total,
        paymentMethod,
        paymentSummary,
        deliverySlot,
        customer: {
          name: name.trim(),
          phone: phone.replace(/\D/g, ''),
          address: address.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
        },
        status: 'Order Confirmed — Kitchen Preparing Items',
      };

      setConfirmedOrder(newOrder);
      setStep('confirmed');
      onOrderComplete(newOrder);
    }, 1550);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Doorstep checkout"
    >
      <div className="bg-white border border-[#E5E2DC] rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl my-auto">
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-[#E5E2DC] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1510]">
              {step === 'confirmed' ? 'Order Confirmed' : 'Doorstep Checkout'}
            </h2>
            <p className="text-xs text-[#63584F] mt-0.5">{sourceLabel}</p>
          </div>
          {step !== 'processing' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              className="p-2 rounded-lg text-[#63584F] hover:text-[#1C1510] hover:bg-[#F3F2EE] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Step Indicator */}
        {(step === 'address' || step === 'payment') && (
          <div className="px-6 py-3 bg-[#FAFAF9] border-b border-[#E5E2DC] flex items-center gap-6 text-xs">
            <div
              className={`flex items-center gap-2 font-semibold ${
                step === 'address' ? 'text-[#C84B14]' : 'text-[#2E5E36]'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-current/15 flex items-center justify-center font-mono text-[11px]">
                {step === 'payment' ? <Check className="w-3 h-3" /> : '1'}
              </span>
              <span>Delivery Address</span>
            </div>
            <span className="text-[#CFCAC2]">—</span>
            <div
              className={`flex items-center gap-2 font-semibold ${
                step === 'payment' ? 'text-[#C84B14]' : 'text-[#8A7E74]'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-current/15 flex items-center justify-center font-mono text-[11px]">
                2
              </span>
              <span>Payment &amp; Confirm</span>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* STEP 1: ADDRESS */}
          {step === 'address' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1510]">
                  <MapPin className="w-4 h-4 text-[#C84B14]" />
                  <span>Delivery Details</span>
                </div>

                {error && (
                  <p className="text-xs text-[#C84B14] bg-[#C84B14]/8 border border-[#C84B14]/25 rounded-lg px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#63584F] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Lakshmi Narayana"
                      className="w-full px-3 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#63584F] mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d\s+-]/g, '').slice(0, 12))}
                      placeholder="10-digit mobile"
                      className="w-full px-3 py-2.5 text-sm font-mono bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#63584F] mb-1">
                    Flat / House No., Building &amp; Street
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Flat 402, Jubilee Residency, Road No. 12"
                    className="w-full px-3 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#63584F] mb-1">
                      City &amp; State
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#63584F] mb-1">
                      PIN Code
                    </label>
                    <input
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="500081"
                      className="w-full px-3 py-2.5 text-sm font-mono bg-[#FAFAF9] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <label className="block text-xs font-medium text-[#63584F]">
                    Select Delivery Window
                  </label>
                  <div className="space-y-2">
                    {DELIVERY_SLOTS.map((slot) => (
                      <label
                        key={slot}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                          deliverySlot === slot
                            ? 'border-[#C84B14] bg-[#FAFAF9]'
                            : 'border-[#E5E2DC] hover:bg-[#FAFAF9]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="deliverySlot"
                            checked={deliverySlot === slot}
                            onChange={() => setDeliverySlot(slot)}
                            className="accent-[#C84B14]"
                          />
                          <span className="text-xs font-medium text-[#1C1510]">{slot}</span>
                        </div>
                        <Truck className="w-3.5 h-3.5 text-[#63584F]" />
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Order Summary Card */}
              <div className="lg:col-span-5 bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#1C1510]">
                    Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)
                  </h3>
                  <ul className="space-y-2 max-h-52 overflow-y-auto pr-1 text-xs">
                    {items.map((item) => (
                      <li key={item.key} className="flex justify-between gap-2">
                        <span className="text-[#1C1510] truncate">
                          {item.quantity} × {item.name}
                        </span>
                        <span className="font-mono tabular-nums text-[#1C1510] shrink-0">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5 pt-3 border-t border-[#E5E2DC] text-xs">
                  <div className="flex justify-between text-[#63584F]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums text-[#1C1510]">
                      {formatINR(subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#63584F]">
                    <span>Delivery</span>
                    <span className="font-mono tabular-nums text-[#2E5E36] font-medium">
                      {deliveryFee === 0 ? 'Free' : formatINR(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#63584F]">
                    <span>GST (5%)</span>
                    <span className="font-mono tabular-nums text-[#1C1510]">
                      {formatINR(tax)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-semibold text-[#1C1510] pt-2 border-t border-[#E5E2DC]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatINR(total)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PAYMENT */}
          {step === 'payment' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-5">
                {error && (
                  <p className="text-xs text-[#C84B14] bg-[#C84B14]/8 border border-[#C84B14]/25 rounded-lg px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                {/* Payment Method Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'upi', label: 'UPI', icon: Smartphone },
                      { id: 'card', label: 'Card', icon: CreditCard },
                      { id: 'netbanking', label: 'Net Banking', icon: Building2 },
                      { id: 'cod', label: 'Cash / COD', icon: Wallet },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(m.id);
                          setError(null);
                        }}
                        className={`p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#C84B14] bg-[#C84B14]/5 text-[#C84B14]'
                            : 'border-[#E5E2DC] bg-white text-[#63584F] hover:text-[#1C1510]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="whitespace-nowrap">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* UPI Payment Form */}
                {paymentMethod === 'upi' && (
                  <div className="bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-5 space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-[#1C1510] mb-2">
                        Choose UPI App
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {UPI_APPS.map((app) => (
                          <button
                            key={app}
                            type="button"
                            onClick={() => setUpiApp(app)}
                            className={`py-2 px-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                              upiApp === app
                                ? 'bg-[#1C1510] text-white border-[#1C1510]'
                                : 'bg-white text-[#1C1510] border-[#E5E2DC] hover:bg-[#F3F2EE]'
                            }`}
                          >
                            {app}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#63584F] mb-1">
                        Enter UPI ID (VPA)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => {
                            setUpiId(e.target.value);
                            setUpiVerified(false);
                          }}
                          placeholder="yourname@okhdfcbank"
                          className="flex-1 px-3 py-2.5 text-sm font-mono bg-white border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14]"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyUpi}
                          className="px-4 py-2 text-xs font-semibold text-[#1C1510] bg-white border border-[#E5E2DC] hover:bg-[#F3F2EE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Verify ID
                        </button>
                      </div>
                      {upiVerified && (
                        <p className="text-xs text-[#2E5E36] font-medium mt-1.5 inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>UPI ID verified · Ready for instant approval on {upiApp}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Credit / Debit Card Form */}
                {paymentMethod === 'card' && (
                  <div className="bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-5 space-y-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-[#63584F]">
                          Card Number
                        </label>
                        {cardDigits.length > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-[#1C1510]">
                            {cardBrand}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                        placeholder="4532 8910 2234 5678"
                        className="w-full px-3 py-2.5 text-sm font-mono tracking-wider bg-white border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#63584F] mb-1">
                          Expiry Date
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                          placeholder="MM/YY"
                          className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#63584F] mb-1">
                          CVV
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) =>
                            setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="•••"
                          className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#63584F] mb-1">
                        Name on Card
                      </label>
                      <input
                        type="text"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        placeholder="Full name printed on card"
                        className="w-full px-3 py-2.5 text-sm bg-white border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#C84B14]"
                      />
                    </div>
                  </div>
                )}

                {/* Net Banking Selector */}
                {paymentMethod === 'netbanking' && (
                  <div className="bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-5 space-y-3">
                    <p className="text-xs font-semibold text-[#1C1510]">
                      Select Your Bank
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {BANKS.map((bank) => (
                        <label
                          key={bank}
                          className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                            selectedBank === bank
                              ? 'bg-white border-[#C84B14]'
                              : 'bg-white/60 border-[#E5E2DC] hover:bg-white'
                          }`}
                        >
                          <input
                            type="radio"
                            name="bank"
                            checked={selectedBank === bank}
                            onChange={() => setSelectedBank(bank)}
                            className="accent-[#C84B14]"
                          />
                          <span className="text-xs font-medium text-[#1C1510]">{bank}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cash on Delivery */}
                {paymentMethod === 'cod' && (
                  <div className="bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-5 space-y-2 text-xs text-[#63584F]">
                    <p className="text-sm font-semibold text-[#1C1510]">
                      Pay at Your Doorstep
                    </p>
                    <p className="leading-relaxed">
                      Pay <strong className="font-mono text-[#1C1510]">{formatINR(total)}</strong>{' '}
                      by cash or scan the delivery partner’s UPI QR code when your fresh items
                      arrive.
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-2 text-[11px] text-[#63584F]">
                  <Lock className="w-3.5 h-3.5 text-[#2E5E36]" />
                  <span>256-bit TLS encrypted payment · PCI-DSS compliant checkout</span>
                </div>
              </div>

              {/* Delivery & Amount Summary Sidebar */}
              <div className="lg:col-span-5 bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-5 space-y-4">
                <div className="space-y-1 text-xs pb-3 border-b border-[#E5E2DC]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1C1510]">Delivering to</span>
                    <button
                      type="button"
                      onClick={() => setStep('address')}
                      className="text-[#C84B14] hover:underline font-medium cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <p className="text-[#1C1510] font-medium">{name}</p>
                  <p className="text-[#63584F]">
                    {address}, {city} – {pincode}
                  </p>
                  <p className="text-[#63584F] font-mono">+91 {phone.replace(/\D/g, '')}</p>
                  <p className="text-[#2E5E36] font-medium pt-1">{deliverySlot}</p>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#63584F]">
                    <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                    <span className="font-mono tabular-nums text-[#1C1510]">
                      {formatINR(subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#63584F]">
                    <span>Delivery</span>
                    <span className="font-mono tabular-nums text-[#2E5E36] font-medium">
                      {deliveryFee === 0 ? 'Free' : formatINR(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#63584F]">
                    <span>GST (5%)</span>
                    <span className="font-mono tabular-nums text-[#1C1510]">
                      {formatINR(tax)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-semibold text-[#1C1510] pt-2.5 border-t border-[#E5E2DC]">
                    <span>Amount Payable</span>
                    <span className="font-mono tabular-nums">{formatINR(total)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: AUTHORIZATION PROCESSING */}
          {step === 'processing' && (
            <div className="py-16 text-center space-y-4">
              <Loader2 className="w-10 h-10 text-[#C84B14] animate-spin mx-auto" />
              <h3 className="font-display text-2xl font-semibold text-[#1C1510]">
                {processingMessage}
              </h3>
              <p className="text-sm text-[#63584F] max-w-sm mx-auto">
                Please do not close or refresh this window while we confirm your transaction.
              </p>
            </div>
          )}

          {/* STEP 4: CONFIRMED RECEIPT */}
          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-6">
              <div className="bg-[#EDF4EE] border border-[#2E5E36]/20 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <CheckCircle2 className="w-7 h-7 text-[#2E5E36] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#1C1510]">
                      Thank you, {confirmedOrder.customer.name}!
                    </h3>
                    <p className="text-sm text-[#2E5E36] font-medium mt-0.5">
                      {confirmedOrder.status}
                    </p>
                    <p className="text-xs text-[#63584F] mt-1">
                      Scheduled arrival: <strong className="text-[#1C1510]">{confirmedOrder.deliverySlot}</strong>
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right font-mono tabular-nums text-xs space-y-0.5 shrink-0">
                  <p className="text-[#63584F]">Order ID</p>
                  <p className="text-base font-semibold text-[#1C1510]">
                    {confirmedOrder.orderId}
                  </p>
                  <p className="text-[11px] text-[#63584F]">
                    Ref: {confirmedOrder.transactionRef}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
                <div className="md:col-span-7 bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-4 space-y-2.5">
                  <p className="font-semibold text-[#1C1510] text-sm">Items Confirmed</p>
                  <ul className="divide-y divide-[#E5E2DC]">
                    {confirmedOrder.items.map((item) => (
                      <li key={item.key} className="py-2 flex justify-between gap-2">
                        <div>
                          <p className="font-medium text-[#1C1510]">
                            {item.quantity} × {item.name}
                          </p>
                          <p className="text-[#63584F]">{item.subtitle}</p>
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-[#1C1510]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="md:col-span-5 bg-[#FAFAF9] border border-[#E5E2DC] rounded-xl p-4 space-y-3">
                  <div>
                    <p className="font-semibold text-[#1C1510] mb-1">Delivery Address</p>
                    <p className="text-[#63584F] leading-relaxed">
                      {confirmedOrder.customer.address}, {confirmedOrder.customer.city} –{' '}
                      {confirmedOrder.customer.pincode}
                    </p>
                    <p className="text-[#63584F] font-mono mt-0.5">
                      +91 {confirmedOrder.customer.phone}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E5E2DC] space-y-1">
                    <p className="font-semibold text-[#1C1510] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#2E5E36]" />
                      <span>{confirmedOrder.paymentSummary}</span>
                    </p>
                    <div className="flex justify-between pt-2 text-sm font-semibold text-[#1C1510]">
                      <span>Total Paid</span>
                      <span className="font-mono tabular-nums">
                        {formatINR(confirmedOrder.total)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Action Bar */}
        {step !== 'processing' && (
          <div className="px-6 py-4 border-t border-[#E5E2DC] bg-white flex items-center justify-between gap-3">
            {step === 'address' && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-[#63584F] hover:text-[#1C1510] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={validateAddressAndContinue}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-xl transition-colors cursor-pointer"
                >
                  Continue to Payment
                </button>
              </>
            )}

            {step === 'payment' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('address');
                  }}
                  className="px-4 py-2.5 text-sm font-medium text-[#63584F] hover:text-[#1C1510] cursor-pointer"
                >
                  Back to Address
                </button>
                <button
                  type="button"
                  onClick={handleCompletePayment}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-xl transition-colors cursor-pointer"
                >
                  {paymentMethod === 'cod'
                    ? `Place Order · ${formatINR(total)}`
                    : `Pay ${formatINR(total)}`}
                </button>
              </>
            )}

            {step === 'confirmed' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewOrderHistory();
                  }}
                  className="px-4 py-2.5 text-sm font-semibold text-[#1C1510] bg-[#F3F2EE] hover:bg-[#E5E2DC] rounded-xl transition-colors cursor-pointer"
                >
                  View Order History
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C84B14] hover:bg-[#AD3E0E] rounded-xl transition-colors cursor-pointer"
                >
                  Continue Cooking
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
