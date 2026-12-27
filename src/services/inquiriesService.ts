/**
 * Inquiries service layer — directly backed by our live Firebase Firestore `quoteRequests` collection
 * and secure backend image storage (`/api/quote-images/*`).
 */
export {
  deleteQuoteRequest,
  fetchProtectedImageObjectUrl,
  listQuoteRequests,
  QUOTE_LIMITS,
  QUOTE_STATUSES,
  submitQuoteRequest,
  updateQuoteRequest,
  uploadQuoteImage,
  type PreferredContactMethod,
  type QuoteFormValues,
  type QuoteImageRef,
  type QuoteRequestRecord,
  type QuoteStatus,
} from '../lib/quoteService';
