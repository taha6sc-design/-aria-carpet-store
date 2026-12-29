import type { AppRoute } from '../types/commerce';

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '');

  if (!cleaned || cleaned === '/') return { page: 'home' };

  if (cleaned.startsWith('/shop')) {
    const queryIndex = cleaned.indexOf('?');
    if (queryIndex !== -1) {
      const params = new URLSearchParams(cleaned.slice(queryIndex + 1));
      return { page: 'shop', category: params.get('category') ?? undefined };
    }
    return { page: 'shop' };
  }

  if (cleaned.startsWith('/product/')) {
    const slug = decodeURIComponent(cleaned.slice('/product/'.length).split('?')[0]);
    if (slug) return { page: 'product', slug };
    return { page: 'shop' };
  }

  if (cleaned === '/cart') return { page: 'cart' };
  if (cleaned === '/checkout') return { page: 'checkout' };
  if (cleaned === '/orders') return { page: 'orders' };

  if (cleaned.startsWith('/track')) {
    const queryIndex = cleaned.indexOf('?');
    if (queryIndex !== -1) {
      const params = new URLSearchParams(cleaned.slice(queryIndex + 1));
      return {
        page: 'track',
        ref: params.get('ref') ?? undefined,
        payment: params.get('payment') ?? undefined,
      };
    }
    return { page: 'track' };
  }

  if (cleaned === '/account') return { page: 'account' };
  if (cleaned === '/wishlist') return { page: 'wishlist' };
  if (cleaned === '/about') return { page: 'about' };
  if (cleaned === '/quote') return { page: 'quote' };
  if (cleaned === '/admin') return { page: 'admin' };

  // Plain section anchor on the homepage
  if (!cleaned.startsWith('/')) {
    return { page: 'home', anchor: cleaned };
  }

  return { page: 'home' };
}

export function buildHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return route.anchor ? `#${route.anchor}` : '#/';
    case 'shop':
      return route.category ? `#/shop?category=${encodeURIComponent(route.category)}` : '#/shop';
    case 'product':
      return `#/product/${encodeURIComponent(route.slug)}`;
    case 'cart':
      return '#/cart';
    case 'checkout':
      return '#/checkout';
    case 'orders':
      return '#/orders';
    case 'track': {
      const params = new URLSearchParams();
      if (route.ref) params.set('ref', route.ref);
      if (route.payment) params.set('payment', route.payment);
      const qs = params.toString();
      return qs ? `#/track?${qs}` : '#/track';
    }
    case 'account':
      return '#/account';
    case 'wishlist':
      return '#/wishlist';
    case 'about':
      return '#/about';
    case 'quote':
      return '#/quote';
    case 'admin':
      return '#/admin';
  }
}

export function navigateTo(route: AppRoute): void {
  const nextHash = buildHash(route);
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash;
  } else if (route.page === 'home' && route.anchor) {
    const el = document.getElementById(route.anchor);
    el?.scrollIntoView({ behavior: 'smooth' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
