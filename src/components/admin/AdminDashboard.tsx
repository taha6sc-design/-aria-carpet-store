import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import {
  deleteQuoteRequest,
  listQuoteRequests,
  QUOTE_LIMITS,
  QUOTE_STATUSES,
  updateQuoteRequest,
  type QuoteRequestRecord,
  type QuoteStatus,
} from '../../lib/quoteService';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { AdminSecondaryTab, type AdminTabKey } from './AdminSecondaryTab';
import { ProtectedImage } from './ProtectedImage';

interface AdminDashboardProps {
  onBackToHome: () => void;
}

const STATUS_BADGE_CLASSES: Record<QuoteStatus, string> = {
  new: 'border-[#9C815D] bg-[#9C815D]/12 text-[#5E492D]',
  under_review: 'border-[#5F6F7E] bg-[#5F6F7E]/10 text-[#2E3F4E]',
  quoted: 'border-[#4D6B53] bg-[#4D6B53]/12 text-[#29432F]',
  completed: 'border-[#141413] bg-[#141413] text-[#FAF9F6]',
  rejected: 'border-[#8D4B46] bg-[#8D4B46]/10 text-[#6B2F2B]',
};

export function AdminDashboard({ onBackToHome }: AdminDashboardProps) {
  const { locale, dir, t } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const {
    user,
    loading: authLoading,
    isAdmin,
    adminCheckLoading,
    authError,
    signInWithGoogle,
    signOut,
    getIdToken,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTabKey>('quotes');
  const [requests, setRequests] = useState<QuoteRequestRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuoteStatus | 'all'>('all');

  const [selected, setSelected] = useState<QuoteRequestRecord | null>(null);
  const [draftStatus, setDraftStatus] = useState<QuoteStatus>('new');
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(null);

  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const closeDrawer = useCallback(() => {
    setSelected(null);
    setConfirmDelete(false);
    setSaveMessage(null);
    setSaveError(null);
  }, []);

  useDrawerA11y({
    isOpen: Boolean(selected) && !lightbox,
    onClose: closeDrawer,
    containerRef: drawerRef,
    initialFocusRef: closeButtonRef,
  });

  useEffect(() => {
    if (!lightbox) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightbox]);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingList(true);
    setListError(null);
    try {
      const [rows, token] = await Promise.all([listQuoteRequests(), getIdToken()]);
      setRequests(rows);
      setIdToken(token);
    } catch {
      setListError(t.admin.loadError);
    } finally {
      setLoadingList(false);
    }
  }, [isAdmin, getIdToken, t.admin.loadError]);

  useEffect(() => {
    if (isAdmin) {
      void loadData();
    } else {
      setRequests([]);
      setIdToken(null);
    }
  }, [isAdmin, loadData]);

  const openDetail = async (record: QuoteRequestRecord) => {
    setSelected(record);
    setDraftStatus(record.status);
    setDraftNotes(record.adminNotes);
    setSaveMessage(null);
    setSaveError(null);
    setConfirmDelete(false);
    const freshToken = await getIdToken();
    if (freshToken) setIdToken(freshToken);
  };

  const handleSave = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      await updateQuoteRequest(selected.id, {
        status: draftStatus,
        adminNotes: draftNotes,
      });
      const now = new Date();
      setRequests((prev) =>
        prev.map((row) =>
          row.id === selected.id
            ? { ...row, status: draftStatus, adminNotes: draftNotes.trim(), updatedAt: now }
            : row
        )
      );
      setSelected((prev) =>
        prev
          ? { ...prev, status: draftStatus, adminNotes: draftNotes.trim(), updatedAt: now }
          : null
      );
      setSaveMessage(t.admin.detail.savedMessage);
    } catch {
      setSaveError(t.admin.detail.saveError);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected || deleting) return;
    setDeleting(true);
    setSaveError(null);
    try {
      const token = await getIdToken();
      await deleteQuoteRequest(selected, token);
      setRequests((prev) => prev.filter((row) => row.id !== selected.id));
      closeDrawer();
    } catch {
      setSaveError(t.admin.detail.saveError);
    } finally {
      setDeleting(false);
    }
  };

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : locale === 'ar' ? 'ar' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      const fullName = `${row.firstName} ${row.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        row.phoneNumber.toLowerCase().includes(q) ||
        row.inquiryCode.toLowerCase().includes(q)
      );
    });
  }, [requests, searchQuery, statusFilter]);

  const formatDate = (date: Date | null): string => {
    if (!date) return t.admin.detail.notProvidedLabel;
    return dateFormatter.format(date);
  };

  return (
    <section
      id="admin"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-[13px] font-medium text-[#4F4B44] transition-colors hover:text-[#141413]"
          >
            <BackIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            <span>{t.admin.backToStoreLabel}</span>
          </button>

          {user && (
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-[12px] text-[#58554F]">
                {t.admin.signedInAsLabel}:{' '}
                <strong dir="ltr" className="font-medium text-[#141413]">
                  {user.email}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 border border-[#D6D1C6] px-4 text-[12px] font-medium text-[#141413] transition-colors hover:border-[#141413]"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>{t.admin.signOutLabel}</span>
              </button>
            </div>
          )}
        </div>

        <SectionHeading
          kicker={t.admin.kicker}
          title={t.admin.title}
          description={t.admin.description}
          tone="light"
        />

        {/* Auth States */}
        {authLoading || adminCheckLoading ? (
          <div className="mt-12 flex items-center gap-3 border border-[#D6D1C6] bg-[#FAF9F6] p-10 text-[14px] text-[#58554F]">
            <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" aria-hidden="true" />
            <span>{t.admin.verifyingAccessLabel}</span>
          </div>
        ) : !user ? (
          <div className="mt-12 max-w-xl border border-[#D6D1C6] bg-[#FAF9F6] p-8 sm:p-10">
            <div className="flex items-center gap-2.5 text-[#7B6343]">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span className="text-[13px] font-medium">{t.admin.signInHeading}</span>
            </div>
            <p className="mt-4 text-[14px] leading-[1.85] text-[#55514B]">
              {t.admin.signInDescription}
            </p>
            {authError && (
              <p role="alert" className="mt-4 text-[13px] text-[#8D4B46]">
                {authError}
              </p>
            )}
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="mt-6 inline-flex min-h-[46px] cursor-pointer items-center justify-center border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343]"
            >
              {t.admin.signInButtonLabel}
            </button>
          </div>
        ) : !isAdmin ? (
          <div
            role="alert"
            className="mt-12 max-w-xl border border-[#D8B9B6] bg-[#FAF4F3] p-8 sm:p-10"
          >
            <div className="flex items-center gap-2.5 text-[#7A3530]">
              <AlertCircle className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <h3 className="text-[16px] font-medium">{t.admin.accessDeniedTitle}</h3>
            </div>
            <p className="mt-3 text-[14px] leading-[1.8] text-[#5C3A37]">
              {t.admin.accessDeniedDescription}
            </p>
          </div>
        ) : (
          <div className="mt-10">
            {/* Admin Module Tabs */}
            <div className="mb-8 flex flex-wrap gap-2 border-b border-[#D6D1C6] pb-4">
              {(
                [
                  { key: 'quotes', label: st.adminTabs.quotes, live: true },
                  { key: 'products', label: st.adminTabs.products, live: false },
                  { key: 'categories', label: st.adminTabs.categories, live: false },
                  { key: 'orders', label: st.adminTabs.orders, live: false },
                  { key: 'customers', label: st.adminTabs.customers, live: false },
                  { key: 'content', label: st.adminTabs.content, live: false },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    aria-pressed={isActive}
                    className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 border px-4 text-[12px] font-medium transition-colors ${
                      isActive
                        ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                        : 'border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] hover:border-[#9C815D]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] ${
                        isActive
                          ? tab.live
                            ? 'text-[#D6C19F]'
                            : 'text-[#CFC9BF]'
                          : tab.live
                            ? 'text-[#2E5438]'
                            : 'text-[#7A7368]'
                      }`}
                    >
                      {tab.live ? st.adminTabs.liveDbBadge : st.adminTabs.demoOnlyBadge}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeTab !== 'quotes' ? (
              <AdminSecondaryTab tab={activeTab} />
            ) : (
              <>
            {/* Toolbar: Search, Filter, Refresh */}
            <div className="flex flex-col gap-4 border-y border-[#D6D1C6] py-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#6B655B]"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.admin.searchPlaceholder}
                  aria-label={t.admin.searchPlaceholder}
                  className="min-h-[42px] w-full border border-[#D6D1C6] bg-[#FAF9F6] py-2 ps-10 pe-4 text-[13px] text-[#141413] placeholder:text-[#7A7368] focus:border-[#9C815D] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="sr-only" htmlFor="admin-status-filter">
                  {t.admin.statusFilterLabel}
                </label>
                <select
                  id="admin-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as QuoteStatus | 'all')}
                  className="min-h-[42px] border border-[#D6D1C6] bg-[#FAF9F6] px-4 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                >
                  <option value="all">{t.admin.allStatusesLabel}</option>
                  {QUOTE_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {t.admin.statuses[status]}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => void loadData()}
                  disabled={loadingList}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#D6D1C6] bg-[#FAF9F6] px-4 text-[13px] font-medium text-[#141413] transition-colors hover:border-[#141413] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loadingList ? 'animate-spin' : ''}`}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span>{t.admin.refreshLabel}</span>
                </button>

                <span className="tabular-nums text-[12px] text-[#58554F]">
                  {filteredRequests.length} {t.admin.totalCountLabel}
                </span>
              </div>
            </div>

            {listError && (
              <div
                role="alert"
                className="mt-6 flex items-center gap-2.5 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>{listError}</span>
              </div>
            )}

            {loadingList ? (
              <div className="mt-8 flex items-center gap-3 py-12 text-[14px] text-[#58554F]">
                <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" aria-hidden="true" />
                <span>{t.admin.loadingLabel}</span>
              </div>
            ) : requests.length === 0 ? (
              <div className="mt-8 border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-14 text-center">
                <h3 className="font-display text-[22px] text-[#141413]">
                  {t.admin.emptyStateTitle}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-[14px] text-[#58554F]">
                  {t.admin.emptyStateDescription}
                </p>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="mt-8 border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-12 text-center text-[14px] text-[#58554F]">
                {t.admin.noMatchesLabel}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="mt-6 hidden overflow-x-auto border border-[#D6D1C6] bg-[#FAF9F6] md:block">
                  <table className="w-full border-collapse text-start text-[13px]">
                    <thead>
                      <tr className="border-b border-[#D6D1C6] bg-[#ECE9E2]/60 text-[#4F4B44]">
                        <th className="px-4 py-3.5 text-start font-medium">
                          {t.admin.table.reference}
                        </th>
                        <th className="px-4 py-3.5 text-start font-medium">
                          {t.admin.table.customer}
                        </th>
                        <th className="px-4 py-3.5 text-start font-medium">
                          {t.admin.table.phone}
                        </th>
                        <th className="px-4 py-3.5 text-start font-medium">
                          {t.admin.table.carpet}
                        </th>
                        <th className="px-4 py-3.5 text-start font-medium">
                          {t.admin.table.images}
                        </th>
                        <th className="px-4 py-3.5 text-start font-medium">
                          {t.admin.table.submitted}
                        </th>
                        <th className="px-4 py-3.5 text-start font-medium">
                          {t.admin.table.status}
                        </th>
                        <th className="px-4 py-3.5 text-end font-medium">
                          {t.admin.table.actions}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRequests.map((row) => (
                        <tr
                          key={row.id}
                          className="border-b border-[#E5E1D8] transition-colors last:border-b-0 hover:bg-[#F3F1EC]"
                        >
                          <td
                            dir="ltr"
                            className="tabular-nums px-4 py-4 text-start font-mono text-[12px] text-[#58554F]"
                          >
                            {row.inquiryCode}
                          </td>
                          <td className="px-4 py-4 font-medium text-[#141413]">
                            {row.firstName} {row.lastName}
                          </td>
                          <td dir="ltr" className="tabular-nums px-4 py-4 text-start text-[#141413]">
                            <a href={`tel:${row.phoneNumber}`} className="hover:text-[#7B6343]">
                              {row.phoneNumber}
                            </a>
                          </td>
                          <td className="px-4 py-4 text-[#4F4B44]">
                            {row.carpetNameOrDesign || row.carpetType || '—'}
                          </td>
                          <td className="tabular-nums px-4 py-4 text-[#4F4B44]">
                            {row.images.length}
                          </td>
                          <td className="px-4 py-4 text-[#58554F]">{formatDate(row.createdAt)}</td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-block border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${STATUS_BADGE_CLASSES[row.status]}`}
                            >
                              {t.admin.statuses[row.status]}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-end">
                            <button
                              type="button"
                              onClick={() => void openDetail(row)}
                              className="cursor-pointer border border-[#141413] px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap text-[#141413] transition-colors hover:bg-[#141413] hover:text-[#FAF9F6]"
                            >
                              {t.admin.viewDetailsLabel}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <ul className="mt-6 space-y-4 md:hidden">
                  {filteredRequests.map((row) => (
                    <li
                      key={row.id}
                      className="border border-[#D6D1C6] bg-[#FAF9F6] p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[15px] font-medium text-[#141413]">
                            {row.firstName} {row.lastName}
                          </p>
                          <p
                            dir="ltr"
                            className="tabular-nums mt-1 text-start font-mono text-[11px] text-[#6B655B]"
                          >
                            {row.inquiryCode}
                          </p>
                        </div>
                        <span
                          className={`inline-block shrink-0 border px-2.5 py-1 text-[11px] font-medium ${STATUS_BADGE_CLASSES[row.status]}`}
                        >
                          {t.admin.statuses[row.status]}
                        </span>
                      </div>

                      <div className="mt-4 space-y-1.5 text-[13px] text-[#4F4B44]">
                        <p dir="ltr" className="tabular-nums text-start">
                          <a href={`tel:${row.phoneNumber}`} className="hover:text-[#7B6343]">
                            {row.phoneNumber}
                          </a>
                        </p>
                        <p>{row.carpetNameOrDesign || row.carpetType || '—'}</p>
                        <p className="text-[12px] text-[#6B655B]">{formatDate(row.createdAt)}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void openDetail(row)}
                        className="mt-4 min-h-[42px] w-full cursor-pointer border border-[#141413] text-[12px] font-medium text-[#141413] transition-colors hover:bg-[#141413] hover:text-[#FAF9F6]"
                      >
                        {t.admin.viewDetailsLabel}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
              </>
            )}
          </div>
        )}
      </Container>

      {/* Inquiry Detail Drawer */}
      <div
        inert={!selected}
        aria-hidden={!selected}
        className={`fixed inset-0 z-50 ${selected ? 'pointer-events-auto' : 'pointer-events-none'}`}
      >
        <div
          onClick={closeDrawer}
          className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${
            selected ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <aside
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label={selected ? `${selected.firstName} ${selected.lastName}` : t.admin.title}
          className={`absolute inset-y-0 end-0 flex w-full max-w-2xl flex-col overflow-y-auto border-s border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            selected ? 'translate-x-0' : 'ltr:translate-x-full rtl:-translate-x-full'
          }`}
        >
          {selected && (
            <div className="flex flex-1 flex-col p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-[#D6D1C6] pb-5">
                <div>
                  <p dir="ltr" className="tabular-nums font-mono text-[12px] text-[#6B655B]">
                    {selected.inquiryCode}
                  </p>
                  <h3 className="font-display mt-1 text-[26px] text-[#141413]">
                    {selected.firstName} {selected.lastName}
                  </h3>
                  <p className="mt-1 text-[12px] text-[#58554F]">
                    {formatDate(selected.createdAt)}
                  </p>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeDrawer}
                  aria-label={t.admin.closeDetailsLabel}
                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] transition-colors hover:border-[#141413]"
                >
                  <X className="h-5 w-5" strokeWidth={1.6} />
                </button>
              </div>

              {/* Customer Info */}
              <div className="mt-6 border-b border-[#E5E1D8] pb-6">
                <h4 className="text-[13px] font-medium text-[#6B655B]">
                  {t.admin.detail.customerSection}
                </h4>
                <dl className="mt-4 grid grid-cols-1 gap-4 text-[14px] sm:grid-cols-2">
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">{t.quote.fields.phoneNumber}</dt>
                    <dd className="mt-1">
                      <a
                        href={`tel:${selected.phoneNumber}`}
                        dir="ltr"
                        className="tabular-nums inline-flex items-center gap-1.5 font-medium text-[#141413] hover:text-[#7B6343]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#9C815D]" strokeWidth={1.6} />
                        <span>{selected.phoneNumber}</span>
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">{t.quote.fields.country}</dt>
                    <dd className="mt-1 text-[#141413]">
                      {selected.country || t.admin.detail.notProvidedLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">
                      {t.quote.fields.preferredContactMethod}
                    </dt>
                    <dd className="mt-1 text-[#141413]">
                      {selected.preferredContactMethod
                        ? t.quote.fields.contactMethods[selected.preferredContactMethod]
                        : t.admin.detail.notProvidedLabel}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Carpet Specs */}
              <div className="mt-6 border-b border-[#E5E1D8] pb-6">
                <h4 className="text-[13px] font-medium text-[#6B655B]">
                  {t.admin.detail.carpetSection}
                </h4>
                <dl className="mt-4 grid grid-cols-1 gap-4 text-[14px] sm:grid-cols-2">
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">
                      {t.quote.fields.carpetNameOrDesign}
                    </dt>
                    <dd className="mt-1 text-[#141413]">
                      {selected.carpetNameOrDesign || t.admin.detail.notProvidedLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">{t.quote.fields.carpetType}</dt>
                    <dd className="mt-1 text-[#141413]">
                      {selected.carpetType || t.admin.detail.notProvidedLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">{t.quote.fields.dimensions}</dt>
                    <dd className="mt-1 text-[#141413]">
                      {selected.dimensions || t.admin.detail.notProvidedLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">{t.quote.fields.material}</dt>
                    <dd className="mt-1 text-[#141413]">
                      {selected.material || t.admin.detail.notProvidedLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#6B655B]">
                      {t.quote.fields.preferredQuantity}
                    </dt>
                    <dd className="mt-1 text-[#141413]">
                      {selected.preferredQuantity || t.admin.detail.notProvidedLabel}
                    </dd>
                  </div>
                </dl>
                {selected.additionalDetails && (
                  <div className="mt-4">
                    <p className="text-[12px] text-[#6B655B]">
                      {t.quote.fields.additionalDetails}
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap border border-[#E5E1D8] bg-[#F3F1EC] p-3 text-[13px] leading-[1.8] text-[#2A2825]">
                      {selected.additionalDetails}
                    </p>
                  </div>
                )}
              </div>

              {/* Protected Uploaded Images */}
              <div className="mt-6 border-b border-[#E5E1D8] pb-6">
                <h4 className="text-[13px] font-medium text-[#6B655B]">
                  {t.admin.detail.imagesSection}
                </h4>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {selected.images.map((image) => (
                    <ProtectedImage
                      key={image.id}
                      image={image}
                      idToken={idToken}
                      loadingLabel={t.admin.detail.imageLoadingLabel}
                      errorLabel={t.admin.detail.imageLoadError}
                      openFullLabel={t.admin.detail.openFullImageLabel}
                      onOpenFull={(url, name) => setLightbox({ url, name })}
                    />
                  ))}
                </div>
              </div>

              {/* Admin Status & Private Notes */}
              <div className="mt-6">
                <h4 className="text-[13px] font-medium text-[#6B655B]">
                  {t.admin.detail.adminSection}
                </h4>
                <div className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-detail-status"
                      className="block text-[12px] font-medium text-[#4F4B44]"
                    >
                      {t.admin.detail.statusLabel}
                    </label>
                    <select
                      id="admin-detail-status"
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as QuoteStatus)}
                      className="mt-1.5 min-h-[42px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                    >
                      {QUOTE_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {t.admin.statuses[status]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-detail-notes"
                      className="block text-[12px] font-medium text-[#4F4B44]"
                    >
                      {t.admin.detail.notesLabel}
                    </label>
                    <textarea
                      id="admin-detail-notes"
                      rows={4}
                      maxLength={QUOTE_LIMITS.adminNotesMax}
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder={t.admin.detail.notesPlaceholder}
                      className="mt-1.5 w-full resize-y border border-[#D6D1C6] bg-[#FFFFFF] px-3 py-2.5 text-[13px] text-[#141413] placeholder:text-[#8A8377] focus:border-[#9C815D] focus:outline-none"
                    />
                  </div>

                  {saveMessage && (
                    <p
                      role="status"
                      className="flex items-center gap-2 text-[13px] text-[#2E5438]"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                      <span>{saveMessage}</span>
                    </p>
                  )}

                  {saveError && (
                    <p
                      role="alert"
                      className="flex items-center gap-2 text-[13px] text-[#7A3530]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                      <span>{saveError}</span>
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saving}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-60"
                    >
                      {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      <span>{saving ? t.admin.detail.savingLabel : t.admin.detail.saveLabel}</span>
                    </button>

                    {!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#D8B9B6] px-4 text-[12px] font-medium text-[#7A3530] transition-colors hover:bg-[#FAF4F3]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>{t.admin.detail.deleteLabel}</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 border border-[#D8B9B6] bg-[#FAF4F3] px-3 py-2 text-[12px]">
                        <span className="text-[#5C3A37]">{t.admin.detail.deleteConfirmPrompt}</span>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void handleDelete()}
                          className="cursor-pointer border border-[#7A3530] bg-[#7A3530] px-3 py-1 font-medium text-[#FAF9F6] disabled:opacity-60"
                        >
                          {t.admin.detail.deleteConfirmYes}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="cursor-pointer border border-[#C9C2B6] px-3 py-1 text-[#141413]"
                        >
                          {t.admin.detail.deleteConfirmNo}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Full-size Image Lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.name}
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label={t.admin.closeDetailsLabel}
            className="absolute end-5 top-5 inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#FAF9F6]/40 bg-[#080808]/80 text-[#FAF9F6] hover:border-[#9C815D]"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <img
            src={lightbox.url}
            alt={lightbox.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] object-contain"
          />
        </div>
      )}
    </section>
  );
}
