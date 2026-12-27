'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import ProductImage from '@/app/components/catalog/ProductImage';
import {
  CATEGORIES,
  FABRIC_OPTIONS,
  SIZE_OPTIONS,
  buildWhatsAppUrl,
  formatINR,
  toCsv,
} from '@/app/lib/commerce.mjs';

const EMPTY_PRODUCT = {
  title: '',
  sku: '',
  hsn_code: '6204',
  category: 'Ethnic Wear',
  fabric: 'Pure Cotton',
  is_unstitched: false,
  wholesale_price: 499,
  retail_price: 899,
  moq: 20,
  stock: 50,
  sizes: ['M', 'L', 'XL'],
  image: '',
  ai_model_image: '',
  description: '',
  is_active: true,
  is_featured: false,
  color_variants: [],
};

function downloadCsv(filename, headers, rows) {
  const csv = toCsv(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminPortalPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState('products');
  const [toast, setToast] = useState(null);
  const [dbStatus, setDbStatus] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // Product editor drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#8B0000');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  // Inventory adjustment inline state
  const [stockDelta, setStockDelta] = useState({});

  const notify = useCallback((text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statusRes, prodRes, ordRes, custRes, inqRes, logRes] = await Promise.all([
        fetch('/api/admin/db-status'),
        fetch('/api/admin/products'),
        fetch('/api/admin/orders'),
        fetch('/api/customers'),
        fetch('/api/inquiries'),
        fetch('/api/admin/audit-logs'),
      ]);

      if ([statusRes, prodRes, ordRes, custRes, inqRes].some((r) => r.status === 401)) {
        setAuthenticated(false);
        return;
      }

      if (statusRes.ok) setDbStatus(await statusRes.json());
      if (prodRes.ok) setProducts((await prodRes.json()).products || []);
      if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
      if (custRes.ok) setCustomers((await custRes.json()).customers || []);
      if (inqRes.ok) setInquiries((await inqRes.json()).inquiries || []);
      if (logRes.ok) setAuditLogs((await logRes.json()).logs || []);
    } catch {
      notify('Failed to refresh admin data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setAuthenticated(Boolean(data.authenticated));
        setAuthConfigured(data.configured !== false);
        setAuthChecked(true);
        if (data.authenticated) loadAll();
      })
      .catch(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [loadAll]);

  useEffect(() => {
    if (!drawerOpen && !pendingDelete) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (pendingDelete) setPendingDelete(null);
        else setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, pendingDelete]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLoginError(data.error || 'Authentication failed.');
        return;
      }
      setPassword('');
      setAuthenticated(true);
      loadAll();
    } catch {
      setLoginError('Network error signing in.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => {});
    setAuthenticated(false);
    setProducts([]);
    setOrders([]);
    setCustomers([]);
    setInquiries([]);
    setAuditLogs([]);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_PRODUCT, sku: `KTC-${Date.now().toString().slice(-5)}` });
    setDrawerOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      ...EMPTY_PRODUCT,
      ...p,
      ai_model_image: p.ai_model_image || '',
      color_variants: Array.isArray(p.color_variants) ? p.color_variants : [],
    });
    setDrawerOpen(true);
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Upload failed.', 'error');
        return;
      }
      setForm((prev) => ({ ...prev, image: data.url }));
      notify(`Image uploaded (${data.storage}).`);
    } catch {
      notify('Upload failed due to network error.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/products', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { ...form, id: editingId } : form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Failed to save product.', 'error');
        return;
      }
      setDrawerOpen(false);
      notify(editingId ? 'Product updated.' : 'Product created.');
      loadAll();
    } catch {
      notify('Network error saving product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!pendingDelete) return;
    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(pendingDelete.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Delete failed.', 'error');
        return;
      }
      notify(`Deleted "${pendingDelete.title}".`);
      setPendingDelete(null);
      loadAll();
    } catch {
      notify('Network error deleting product.', 'error');
    }
  };

  const handleAdjustStock = async (id, delta) => {
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, delta: Number(delta), reason: 'admin_adjustment' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Stock update failed.', 'error');
        return;
      }
      notify(`Stock updated to ${data.product.stock}.`);
      setStockDelta((prev) => ({ ...prev, [id]: '' }));
      loadAll();
    } catch {
      notify('Network error updating stock.', 'error');
    }
  };

  const handleOrderPatch = async (id, patch) => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Failed to update order.', 'error');
        return;
      }
      notify('Order updated.');
      loadAll();
    } catch {
      notify('Network error updating order.', 'error');
    }
  };

  const handleInquiryStatus = async (id, status) => {
    try {
      const res = await fetch('/api/admin/inquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Failed to update inquiry.', 'error');
        return;
      }
      notify('Inquiry updated.');
      loadAll();
    } catch {
      notify('Network error updating inquiry.', 'error');
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#070a10] text-zinc-400 flex items-center justify-center text-xs font-mono">
        Checking session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#070a10] flex items-center justify-center p-4 text-white">
        <div className="max-w-md w-full bg-[#0b0f17] border border-zinc-800 rounded-3xl p-8 shadow-2xl space-y-6">
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-black font-black flex items-center justify-center mx-auto mb-3">
              KTC
            </div>
            <h1 className="text-xl font-bold">KTC Admin Portal</h1>
            <p className="text-xs text-zinc-400 mt-1">Server-verified HttpOnly session authentication</p>
          </div>

          {!authConfigured && (
            <div className="p-3 bg-amber-950/60 border border-amber-800 text-amber-200 text-xs rounded-xl">
              Admin auth is not configured. Set <code>ADMIN_PASSWORD_HASH</code> and <code>ADMIN_SESSION_SECRET</code> (32+ chars) in environment variables.
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              autoComplete="current-password"
              required
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            {loginError && (
              <div className="p-3 bg-red-950/60 border border-red-800 text-red-200 text-xs rounded-xl">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              disabled={loggingIn || !authConfigured}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-bold py-3 rounded-xl text-sm cursor-pointer"
            >
              {loggingIn ? 'Signing in...' : 'Sign In →'}
            </button>
          </form>

          <Link href="/" className="block text-center text-xs text-zinc-400 hover:text-white">
            ← Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'products', label: `Products (${products.length})` },
    { id: 'orders', label: `Orders (${orders.length})` },
    { id: 'inventory', label: 'Inventory' },
    { id: 'customers', label: `Customers (${customers.length})` },
    { id: 'inquiries', label: `Inquiries (${inquiries.length})` },
    { id: 'audit', label: 'Audit Logs' },
    { id: 'status', label: 'System Status' },
  ];

  return (
    <div className="min-h-screen bg-[#070a10] text-zinc-100">
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl border ${
            toast.type === 'error'
              ? 'bg-red-950 text-red-200 border-red-800'
              : 'bg-emerald-950 text-emerald-200 border-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      <header className="border-b border-zinc-800 bg-[#0b0f17] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-black text-amber-400">KTC</span>
            <h1 className="text-sm font-bold">Admin Console</h1>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
              dbStatus?.configured
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                : 'bg-amber-950/60 text-amber-300 border-amber-800'
            }`}>
              {dbStatus?.configured ? dbStatus.provider.toUpperCase() : 'LOCAL DEV'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
            >
              {loading ? 'Refreshing...' : '↻ Refresh'}
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold cursor-pointer"
            >
              + New Product
            </button>
            <Link href="/" className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:bg-zinc-800">
              Storefront
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg text-rose-300 hover:bg-rose-950/50 cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                activeTab === t.id
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {activeTab === 'products' && (
          <section className="bg-[#0b0f17] border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-bold">Catalog Products</h2>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'ktc-products.csv',
                    [
                      { key: 'sku', label: 'SKU' },
                      { key: 'title', label: 'Title' },
                      { key: 'category', label: 'Category' },
                      { key: 'hsn_code', label: 'HSN' },
                      { key: 'wholesale_price', label: 'Wholesale Price' },
                      { key: 'retail_price', label: 'Retail Price' },
                      { key: 'moq', label: 'MOQ' },
                      { key: 'stock', label: 'Stock' },
                    ],
                    products
                  )
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
              >
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-900/60 text-zinc-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Category / HSN</th>
                    <th className="py-3 px-4">Wholesale</th>
                    <th className="py-3 px-4">Retail</th>
                    <th className="py-3 px-4">MOQ / Stock</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-900/40">
                      <td className="py-3 px-4 flex items-center gap-3">
                        <div className="relative w-10 h-12 rounded overflow-hidden bg-zinc-800 flex-shrink-0">
                          <ProductImage src={p.image} alt={p.title} fill sizes="40px" className="object-cover" />
                        </div>
                        <div>
                          <div className="font-bold text-white">{p.title}</div>
                          <div className="text-[10px] font-mono text-zinc-400">{p.sku}</div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-zinc-300">
                        <div>{p.category}</div>
                        <div className="text-[10px] font-mono text-zinc-500">HSN {p.hsn_code}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">{formatINR(p.wholesale_price)}</td>
                      <td className="py-3 px-4 font-mono">{formatINR(p.retail_price)}</td>
                      <td className="py-3 px-4 font-mono">
                        {p.moq} / {p.stock}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.is_active ? 'bg-emerald-950 text-emerald-300' : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {p.is_active ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="text-amber-300 hover:underline font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ id: p.id, title: p.title })}
                          className="text-rose-400 hover:underline font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {products.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-zinc-500">
                        No products yet. Click &ldquo;+ New Product&rdquo; to add one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'orders' && (
          <section className="bg-[#0b0f17] border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-bold">Orders &amp; Purchase Orders</h2>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'ktc-orders.csv',
                    [
                      { key: 'display_id', label: 'Order ID' },
                      { key: 'purchase_mode', label: 'Channel' },
                      { key: 'status', label: 'Status' },
                      { key: 'payment_status', label: 'Payment' },
                      { label: 'Buyer', get: (o) => o.customer_snapshot?.business_name || o.customer_snapshot?.name || '' },
                      { key: 'grand_total', label: 'Grand Total' },
                      { key: 'created_at', label: 'Created' },
                    ],
                    orders
                  )
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
              >
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-900/60 text-zinc-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Buyer</th>
                    <th className="py-3 px-4">Total / GST</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4 text-right">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold text-white">{o.display_id}</div>
                        <div className="text-[10px] text-zinc-500 uppercase">{o.purchase_mode}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{o.customer_snapshot?.business_name || o.customer_snapshot?.name || 'Guest'}</div>
                        <div className="text-[10px] font-mono text-zinc-400">{o.customer_snapshot?.phone}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <div>{formatINR(o.grand_total)}</div>
                        <div className="text-[10px] text-zinc-500">GST {formatINR(o.gst_total)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          onChange={(e) => handleOrderPatch(o.id, { status: e.target.value })}
                          className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-[11px]"
                        >
                          {['pending_confirmation', 'pending_payment', 'processing', 'fulfilled', 'shipped', 'delivered', 'cancelled'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={o.payment_status}
                          onChange={(e) => handleOrderPatch(o.id, { payment_status: e.target.value })}
                          className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-[11px]"
                        >
                          {['pending', 'authorized', 'paid', 'terms_30d', 'refunded'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/order/${o.tracking_token}`}
                          target="_blank"
                          className="text-amber-300 hover:underline font-semibold"
                        >
                          View / Print ↗
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {orders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-zinc-500">
                        No persisted orders yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'inventory' && (
          <section className="bg-[#0b0f17] border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h2 className="text-sm font-bold">Stock Ledger</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-900/60 text-zinc-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">SKU / Title</th>
                    <th className="py-3 px-4">On Hand</th>
                    <th className="py-3 px-4">Reserved</th>
                    <th className="py-3 px-4">Available</th>
                    <th className="py-3 px-4">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {products.map((p) => {
                    const available = Math.max(0, Number(p.stock) - Number(p.reserved_stock || 0));
                    return (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <div className="font-bold">{p.title}</div>
                          <div className="text-[10px] font-mono text-zinc-400">{p.sku}</div>
                        </td>
                        <td className="py-3 px-4 font-mono">{p.stock}</td>
                        <td className="py-3 px-4 font-mono">{p.reserved_stock || 0}</td>
                        <td className={`py-3 px-4 font-mono font-bold ${available < 20 ? 'text-amber-300' : 'text-emerald-400'}`}>
                          {available}
                        </td>
                        <td className="py-3 px-4 flex items-center gap-2">
                          <input
                            type="number"
                            value={stockDelta[p.id] ?? ''}
                            onChange={(e) => setStockDelta((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            placeholder="+/- qty"
                            className="w-24 bg-zinc-950 border border-zinc-700 rounded px-2 py-1 font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(p.id, stockDelta[p.id])}
                            disabled={!stockDelta[p.id] || Number(stockDelta[p.id]) === 0}
                            className="px-2.5 py-1 bg-amber-500 disabled:opacity-40 text-black font-bold rounded cursor-pointer"
                          >
                            Apply
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'customers' && (
          <section className="bg-[#0b0f17] border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-bold">Registered Customers</h2>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'ktc-customers.csv',
                    [
                      { key: 'name', label: 'Name' },
                      { key: 'business_name', label: 'Business' },
                      { key: 'phone', label: 'Phone' },
                      { key: 'email', label: 'Email' },
                      { key: 'city', label: 'City' },
                      { key: 'gstin', label: 'GSTIN' },
                      { key: 'account_type', label: 'Channel' },
                    ],
                    customers
                  )
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
              >
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-900/60 text-zinc-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Business / GSTIN</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-4 text-right">WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-bold">{c.name}</td>
                      <td className="py-3 px-4">
                        <div>{c.business_name || '—'}</div>
                        {c.gstin && <div className="text-[10px] font-mono text-amber-300">{c.gstin}</div>}
                      </td>
                      <td className="py-3 px-4 font-mono">+{c.phone}</td>
                      <td className="py-3 px-4">{c.city || '—'}</td>
                      <td className="py-3 px-4 uppercase text-[10px] font-mono">{c.account_type}</td>
                      <td className="py-3 px-4 text-right">
                        <a
                          href={buildWhatsAppUrl(c.phone, `Namaste ${c.name}, greetings from Kamakhya Trading Co!`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-400 hover:underline font-semibold"
                        >
                          Message ↗
                        </a>
                      </td>
                    </tr>
                  ))}
                  {customers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-zinc-500">
                        No registered customers yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'inquiries' && (
          <section className="bg-[#0b0f17] border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h2 className="text-sm font-bold">Inquiries &amp; Restock Requests</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-900/60 text-zinc-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Notes</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {inquiries.map((inq) => (
                    <tr key={inq.id}>
                      <td className="py-3 px-4 uppercase font-mono text-[10px]">{inq.inquiry_type}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold">{inq.customer_name}</div>
                        <div className="text-[10px] font-mono text-zinc-400">{inq.phone}</div>
                      </td>
                      <td className="py-3 px-4 max-w-sm text-zinc-300">{inq.notes}</td>
                      <td className="py-3 px-4">
                        <select
                          value={inq.status}
                          onChange={(e) => handleInquiryStatus(inq.id, e.target.value)}
                          className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-[11px]"
                        >
                          {['pending', 'contacted', 'converted', 'closed'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-zinc-400">
                        {inq.created_at ? new Date(inq.created_at).toLocaleDateString('en-IN') : ''}
                      </td>
                    </tr>
                  ))}
                  {inquiries.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-zinc-500">
                        No inquiries yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'audit' && (
          <section className="bg-[#0b0f17] border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h2 className="text-sm font-bold">Security &amp; Admin Audit Logs</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono">
                <thead className="bg-zinc-900/60 text-zinc-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Entity</th>
                    <th className="py-3 px-4">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 text-zinc-400">
                        {new Date(log.created_at).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 text-amber-300">{log.action}</td>
                      <td className="py-2.5 px-4">{log.entity_type}{log.entity_id ? `:${log.entity_id}` : ''}</td>
                      <td className="py-2.5 px-4 text-zinc-400">{log.ip_address || '—'}</td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-zinc-500 font-sans">
                        Audit logs will appear once a cloud database is connected.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'status' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#0b0f17] border border-zinc-800 rounded-2xl p-5 space-y-2 text-xs">
              <h3 className="font-bold text-sm">Infrastructure Health</h3>
              <p>Database: <strong className="font-mono">{dbStatus?.configured ? dbStatus.provider.toUpperCase() : 'NOT CONFIGURED'}</strong></p>
              <p>Image Storage: <strong className="font-mono">{dbStatus?.storageConfigured ? 'SUPABASE STORAGE' : 'LOCAL DEV FALLBACK'}</strong></p>
              <p>Admin Auth: <strong className="font-mono">{dbStatus?.authConfigured ? 'SCRYPT + HMAC COOKIE' : 'NOT CONFIGURED'}</strong></p>
              <p>AI Assistant: <strong className="font-mono">{dbStatus?.geminiConfigured ? 'GEMINI CONNECTED' : 'CATALOG SEARCH ENGINE'}</strong></p>
            </div>
            <div className="bg-[#0b0f17] border border-zinc-800 rounded-2xl p-5 space-y-2 text-xs text-zinc-300">
              <h3 className="font-bold text-sm text-white">Active India GST Slabs (Sep 22, 2025)</h3>
              <p>Unstitched sarees &amp; fabrics (HSN 5007/5208/5407): <strong>5%</strong></p>
              <p>Readymade apparel ≤ ₹2,500/pc (post-discount): <strong>5%</strong></p>
              <p>Readymade apparel &gt; ₹2,500/pc (post-discount): <strong>18%</strong></p>
            </div>
          </section>
        )}
      </main>

      {/* Product Editor Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Product Editor">
          <div className="fixed inset-0 bg-black/70" onClick={() => setDrawerOpen(false)} />
          <form
            onSubmit={handleSaveProduct}
            className="relative z-10 w-full max-w-lg bg-[#0b0f17] border-l border-zinc-800 h-full overflow-y-auto p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-base font-bold">{editingId ? 'Edit Product' : 'Create Product'}</h2>
              <button type="button" onClick={() => setDrawerOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer">×</button>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1">SKU *</label>
                <input
                  required
                  value={form.sku}
                  onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">HSN Code</label>
                <input
                  value={form.hsn_code}
                  onChange={(e) => setForm((f) => ({ ...f, hsn_code: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2"
                >
                  {CATEGORIES.filter((c) => c !== 'All Collections').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Fabric</label>
                <select
                  value={form.fabric}
                  onChange={(e) => setForm((f) => ({ ...f, fabric: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2"
                >
                  {FABRIC_OPTIONS.map((fab) => (
                    <option key={fab} value={fab}>{fab}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-zinc-400 mb-1">Wholesale ₹</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={form.wholesale_price}
                  onChange={(e) => setForm((f) => ({ ...f, wholesale_price: Number(e.target.value) }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Retail ₹</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={form.retail_price}
                  onChange={(e) => setForm((f) => ({ ...f, retail_price: Number(e.target.value) }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">MOQ</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.moq}
                  onChange={(e) => setForm((f) => ({ ...f, moq: parseInt(e.target.value, 10) || 1 }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Stock</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.stock}
                  onChange={(e) => setForm((f) => ({ ...f, stock: parseInt(e.target.value, 10) || 0 }))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-[11px]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_unstitched)}
                  onChange={(e) => setForm((f) => ({ ...f, is_unstitched: e.target.checked }))}
                />
                <span>Unstitched / Saree (5% GST)</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_featured)}
                  onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
                />
                <span>Featured in Hero</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active !== false}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                />
                <span>Active</span>
              </label>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Sizes</label>
              <div className="flex flex-wrap gap-1.5">
                {SIZE_OPTIONS.map((sz) => {
                  const selected = form.sizes.includes(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          sizes: selected
                            ? f.sizes.filter((s) => s !== sz)
                            : [...f.sizes, sz],
                        }))
                      }
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        selected ? 'bg-amber-500 text-black border-amber-500 font-bold' : 'border-zinc-700 text-zinc-300'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-zinc-400">Primary Image (URL or JPEG/PNG/WebP upload ≤ 4MB) *</label>
              <input
                required
                value={form.image}
                onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
                placeholder="https://..."
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2"
              />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleUploadImage}
                disabled={uploading}
                className="block text-zinc-400"
              />
              {uploading && <p className="text-amber-300">Uploading image...</p>}
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Alternate Styled Image URL (optional)</label>
              <input
                value={form.ai_model_image}
                onChange={(e) => setForm((f) => ({ ...f, ai_model_image: e.target.value }))}
                placeholder="https://..."
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-zinc-400">Color Variants</label>
              <div className="flex gap-2">
                <input
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Color name"
                  className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5"
                />
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="w-10 h-8 rounded bg-zinc-950 border border-zinc-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newColorName.trim()) return;
                    setForm((f) => ({
                      ...f,
                      color_variants: [
                        ...f.color_variants,
                        { color_name: newColorName.trim(), hex_code: newColorHex },
                      ],
                    }));
                    setNewColorName('');
                  }}
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {form.color_variants.map((c, idx) => (
                  <span key={`${c.color_name}-${idx}`} className="inline-flex items-center gap-1.5 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.hex_code }} />
                    <span>{c.color_name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          color_variants: f.color_variants.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-bold rounded-lg cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/75" onClick={() => setPendingDelete(null)} />
          <div className="relative z-10 bg-[#0b0f17] border border-zinc-700 rounded-2xl p-6 max-w-sm w-full space-y-4 text-xs">
            <h3 className="text-sm font-bold text-white">Delete Product?</h3>
            <p className="text-zinc-400">
              Permanently remove <strong>{pendingDelete.title}</strong> from the catalog?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-3 py-2 bg-zinc-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirmed}
                className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
