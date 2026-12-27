'use client';

import { useSyncExternalStore } from 'react';
import { getBuildStoreMode } from './commerce.mjs';

/**
 * Resolves active deployment mode ('retail' | 'wholesale').
 * Server snapshot matches NEXT_PUBLIC_STORE_MODE so Netlify (retail) and
 * Vercel (wholesale) hydrate with zero mismatch.
 */
function getClientStoreMode() {
  if (typeof window === 'undefined') {
    return getBuildStoreMode();
  }
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  if (modeParam === 'retail' || modeParam === 'wholesale') return modeParam;

  const platformParam = params.get('platform');
  if (platformParam === 'netlify') return 'retail';
  if (platformParam === 'vercel') return 'wholesale';

  const host = window.location.hostname.toLowerCase();
  if (host.includes('netlify.app') || host.includes('ktcfashion')) return 'retail';
  if (host.includes('vercel.app')) return 'wholesale';

  return getBuildStoreMode();
}

function subscribe(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
}

function getServerSnapshot() {
  return getBuildStoreMode();
}

export function useStoreMode() {
  return useSyncExternalStore(subscribe, getClientStoreMode, getServerSnapshot);
}

export function useIsRetail() {
  return useStoreMode() === 'retail';
}

export function useIsWholesale() {
  return useStoreMode() === 'wholesale';
}
