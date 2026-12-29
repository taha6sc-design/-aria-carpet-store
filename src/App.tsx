import { useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { LocaleProvider } from './i18n/LocaleContext';
import type { AppRoute } from './types/commerce';
import { navigateTo, parseHashRoute } from './utils/router';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { HeroSection } from './components/sections/HeroSection';
import { CollectionsSection } from './components/sections/CollectionsSection';
import { CraftsmanshipSection } from './components/sections/CraftsmanshipSection';
import { QuoteRequestSection } from './components/sections/QuoteRequestSection';
import { ContactSection } from './components/sections/ContactSection';
import { FeaturedProductsSection } from './components/shop/FeaturedProductsSection';
import { ShopPage } from './components/shop/ShopPage';
import { ProductDetailPage } from './components/shop/ProductDetailPage';
import { CartDrawer } from './components/shop/CartDrawer';
import { CartPage } from './components/shop/CartPage';
import { CheckoutPage } from './components/shop/CheckoutPage';
import { OrdersPage } from './components/shop/OrdersPage';
import { OrderTrackingPage } from './components/shop/OrderTrackingPage';
import { WishlistPage } from './components/shop/WishlistPage';
import { AccountPage } from './components/shop/AccountPage';
import { AboutPage } from './components/shop/AboutPage';
import { AdminDashboard } from './components/admin/AdminDashboard';

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : { page: 'home' }
  );

  useEffect(() => {
    const syncRoute = () => {
      const next = parseHashRoute(window.location.hash);
      setRoute(next);
      if (next.page === 'home' && next.anchor) {
        window.setTimeout(() => {
          document.getElementById(next.anchor!)?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };

    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  }, []);

  const renderMain = () => {
    switch (route.page) {
      case 'shop':
        return <ShopPage initialCategorySlug={route.category} />;
      case 'product':
        return <ProductDetailPage slug={route.slug} />;
      case 'cart':
        return <CartPage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'orders':
        return <OrdersPage />;
      case 'track':
        return <OrderTrackingPage initialReference={route.ref} paymentStatus={route.payment} />;
      case 'account':
        return <AccountPage />;
      case 'wishlist':
        return <WishlistPage />;
      case 'about':
        return <AboutPage />;
      case 'quote':
        return (
          <QuoteRequestSection
            standalone
            onBackToHome={() => navigateTo({ page: 'home' })}
          />
        );
      case 'admin':
        return <AdminDashboard onBackToHome={() => navigateTo({ page: 'home' })} />;
      case 'home':
      default:
        return (
          <>
            <HeroSection />
            <FeaturedProductsSection />
            <CollectionsSection />
            <CraftsmanshipSection />
            <QuoteRequestSection />
            <ContactSection />
          </>
        );
    }
  };

  return (
    <ErrorBoundary>
      <LocaleProvider>
        <AuthProvider>
          <StoreProvider>
            <div className="flex min-h-screen flex-col bg-[#080808]">
              <Navbar />
              <main className="flex-1">{renderMain()}</main>
              <Footer />
              <CartDrawer />
            </div>
          </StoreProvider>
        </AuthProvider>
      </LocaleProvider>
    </ErrorBoundary>
  );
}
