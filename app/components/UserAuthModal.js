'use client';

import { useState, useMemo, useSyncExternalStore } from 'react';
import ModalShell from './ui/ModalShell';
import {
  buildWhatsAppUrl,
  formatINR,
  getPublicWhatsAppNumber,
  getUnitPrice,
} from '@/app/lib/commerce.mjs';
import { validateCustomerInput } from '@/app/lib/validation.mjs';

function subscribeStorage(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function getBuyerSnapshot() {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem('ktc_buyer_user') || '';
  } catch {
    return '';
  }
}

export default function UserAuthModal({
  isOpen,
  onClose,
  products = [],
  initialRestockProduct = null,
  isRetail = false,
}) {
  const buyerRaw = useSyncExternalStore(subscribeStorage, getBuyerSnapshot, () => '');
  const savedUser = useMemo(() => {
    if (!buyerRaw) return null;
    try {
      return JSON.parse(buyerRaw);
    } catch {
      return null;
    }
  }, [buyerRaw]);

  const [localUser, setLocalUser] = useState(undefined);
  const currentUser = localUser !== undefined ? localUser : savedUser;

  const [activeTab, setActiveTab] = useState(initialRestockProduct ? 'restock' : 'profile');
  const [formError, setFormError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  // Profile fields
  const [buyerName, setBuyerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [gstin, setGstin] = useState('');

  // Restock fields
  const [selectedSku, setSelectedSku] = useState(
    initialRestockProduct?.sku || products[0]?.sku || ''
  );
  const [restockQty, setRestockQty] = useState(isRetail ? 1 : initialRestockProduct?.moq || 30);
  const [preferredColor, setPreferredColor] = useState('');
  const [notes, setNotes] = useState('');
  const [lastRestockWaUrl, setLastRestockWaUrl] = useState('');

  // Sync external initialRestockProduct selection cleanly
  const [prevProd, setPrevProd] = useState(initialRestockProduct);
  if (initialRestockProduct !== prevProd) {
    setPrevProd(initialRestockProduct);
    if (initialRestockProduct) {
      setSelectedSku(initialRestockProduct.sku);
      setRestockQty(isRetail ? 1 : initialRestockProduct.moq || 30);
      setActiveTab('restock');
      setLastRestockWaUrl('');
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setFormError('');
    setStatusMsg('');

    const checked = validateCustomerInput({
      name: buyerName,
      business_name: shopName,
      phone,
      email,
      city,
      gstin,
      account_type: isRetail ? 'retail' : 'wholesale',
    });
    if (!checked.ok) {
      setFormError(checked.error);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(checked.data),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.error || 'Could not save profile.');
        return;
      }

      setLocalUser(checked.data);
      try {
        localStorage.setItem('ktc_buyer_user', JSON.stringify(checked.data));
      } catch {}
      setStatusMsg(data.message || 'Details saved.');
      setActiveTab('restock');
    } catch {
      setFormError('Network error saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    setLocalUser(null);
    try {
      localStorage.removeItem('ktc_buyer_user');
    } catch {}
    setStatusMsg('');
  };

  const handleSubmitRestock = async (e) => {
    e.preventDefault();
    setFormError('');
    setStatusMsg('');

    const product = products.find((p) => p.sku === selectedSku) || products[0];
    if (!product) {
      setFormError('Select a product first.');
      return;
    }

    const qty = Math.max(1, Number(restockQty) || 1);
    const contactName = currentUser?.name || buyerName || 'Guest Buyer';
    const contactPhone = currentUser?.phone || phone || '';

    setSaving(true);
    try {
      await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiry_type: 'restock',
          customer_name: contactName,
          business_name: currentUser?.business_name || shopName || '',
          phone: contactPhone,
          city: currentUser?.city || city || '',
          gstin: currentUser?.gstin || gstin || '',
          purchase_mode: isRetail ? 'retail' : 'wholesale',
          items: [{ sku: product.sku, title: product.title, quantity: qty, color: preferredColor }],
          notes: notes || 'Restock / size inquiry',
        }),
      });
    } catch {}

    const message = [
      isRetail ? 'Namaste KTC Fashion!' : 'Namaste Kamakhya Trading Co!',
      '',
      isRetail ? '*Size / Restock Inquiry:*' : '*Restock / Custom Lot Request:*',
      `Product: ${product.title} (${product.sku})`,
      `Qty: ${qty} pc(s)`,
      preferredColor ? `Color: ${preferredColor}` : null,
      notes ? `Notes: ${notes}` : null,
      contactName ? `Name: ${contactName}` : null,
      contactPhone ? `Phone: ${contactPhone}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    setLastRestockWaUrl(buildWhatsAppUrl(getPublicWhatsAppNumber(), message));
    setStatusMsg('Request recorded. Click below to send it directly on WhatsApp.');
    setSaving(false);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={isRetail ? 'Customer Account' : 'Buyer Account & Restock'}
    >
      <div className="relative bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl z-10 border border-neutral-200 animate-fade-in">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100 mb-5">
          <div>
            <h2 className="text-lg font-black uppercase tracking-tight text-neutral-950">
              {isRetail ? 'Customer Account' : 'Buyer Account'}
            </h2>
            <p className="text-xs text-neutral-500">
              {currentUser
                ? `${currentUser.name}${currentUser.city ? ` • ${currentUser.city}` : ''}`
                : isRetail
                ? 'Save your details for faster WhatsApp ordering'
                : 'Save your boutique details for quotes & restock requests'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center cursor-pointer"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="flex border-b border-neutral-200 mb-5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('restock')}
            className={`flex-1 pb-2.5 cursor-pointer border-b-2 ${
              activeTab === 'restock' ? 'border-black text-black' : 'border-transparent text-neutral-400'
            }`}
          >
            {isRetail ? 'Restock / Size Check' : 'Request Restock'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex-1 pb-2.5 cursor-pointer border-b-2 ${
              activeTab === 'profile' ? 'border-black text-black' : 'border-transparent text-neutral-400'
            }`}
          >
            {currentUser ? 'Saved Details' : 'Save Details'}
          </button>
        </div>

        {formError && (
          <p className="mb-4 text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
            {formError}
          </p>
        )}
        {statusMsg && (
          <p className="mb-4 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg">
            {statusMsg}
          </p>
        )}

        {activeTab === 'restock' && (
          <form onSubmit={handleSubmitRestock} className="space-y-3.5 text-xs">
            <div>
              <label className="font-bold text-neutral-700 block mb-1">Garment / SKU</label>
              <select
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-semibold"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.sku}>
                    {p.title} ({p.sku}) — {formatINR(getUnitPrice(p, isRetail ? 'retail' : 'wholesale'))}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-neutral-700 block mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={restockQty}
                  onChange={(e) => setRestockQty(Number(e.target.value))}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-semibold"
                  required
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 block mb-1">Preferred Color</label>
                <input
                  type="text"
                  value={preferredColor}
                  onChange={(e) => setPreferredColor(e.target.value)}
                  placeholder="Optional"
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-neutral-700 block mb-1">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Size, urgency, or delivery city..."
                className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer"
            >
              {saving ? 'Submitting...' : 'Submit Request'}
            </button>

            {lastRestockWaUrl && (
              <a
                href={lastRestockWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full text-center py-3 bg-[#25D366] hover:bg-[#1EBE5A] text-white font-bold rounded-xl"
              >
                Send on WhatsApp →
              </a>
            )}
          </form>
        )}

        {activeTab === 'profile' && (
          currentUser ? (
            <div className="space-y-4 text-xs">
              <div className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Name</span>
                  <span className="font-bold">{currentUser.name}</span>
                </div>
                {currentUser.business_name && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Business</span>
                    <span className="font-bold">{currentUser.business_name}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-neutral-500">Phone</span>
                  <span className="font-mono font-bold">+{currentUser.phone}</span>
                </div>
                {currentUser.city && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500">City</span>
                    <span className="font-bold">{currentUser.city}</span>
                  </div>
                )}
                {currentUser.gstin && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500">GSTIN</span>
                    <span className="font-mono font-bold">{currentUser.gstin}</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2 text-rose-600 font-bold hover:underline cursor-pointer"
              >
                Clear Saved Details on This Device
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Full Name *"
                className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl"
              />
              {!isRetail && (
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="Boutique / Firm Name"
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl"
                />
              )}
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit WhatsApp *"
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City / State"
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl"
                />
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (optional)"
                className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl"
              />
              {!isRetail && (
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="GSTIN (optional, 15 chars)"
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl uppercase font-mono"
                />
              )}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Details'}
              </button>
            </form>
          )
        )}
      </div>
    </ModalShell>
  );
}
