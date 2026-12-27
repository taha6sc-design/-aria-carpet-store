/**
 * Security Rules Specification Matrix for ARIA CARPET.
 * Intended for execution with @firebase/rules-unit-testing against a local Firestore emulator.
 */

export interface RulesTestCase {
  name: string;
  actor: 'anon' | 'nonAdmin' | 'unverifiedAdminEmail' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'allow' | 'deny';
}

const VALID_IMAGE = {
  id: '11111111-1111-4111-8111-111111111111.jpg',
  url: '/api/quote-images/11111111-1111-4111-8111-111111111111.jpg',
  fileName: 'sample-carpet.jpg',
  mimeType: 'image/jpeg',
  sizeBytes: 124560,
};

const VALID_QUOTE = {
  inquiryCode: 'AC-20261226-ABC123',
  firstName: 'Test',
  lastName: 'Customer',
  phoneNumber: '+989130000000',
  country: 'Iran',
  preferredContactMethod: 'phone',
  carpetNameOrDesign: 'Classical Medallion',
  carpetType: 'Hand-knotted',
  dimensions: '200x300 cm',
  material: 'Wool & Silk',
  preferredQuantity: '1',
  additionalDetails: 'Requesting quote details.',
  images: [VALID_IMAGE],
  status: 'new',
  adminNotes: '',
  locale: 'fa',
  createdAt: '<request.time>',
  updatedAt: '<request.time>',
};

export const FIRESTORE_RULES_TEST_MATRIX: RulesTestCase[] = [
  {
    name: 'Anonymous visitor can create a valid quote request with status=new',
    actor: 'anon',
    operation: 'create',
    path: '/quoteRequests/req_00000001',
    payload: VALID_QUOTE,
    expected: 'allow',
  },
  {
    name: 'Anonymous visitor cannot list quote requests',
    actor: 'anon',
    operation: 'list',
    path: '/quoteRequests',
    expected: 'deny',
  },
  {
    name: 'Signed-in non-admin cannot read a quote request',
    actor: 'nonAdmin',
    operation: 'get',
    path: '/quoteRequests/req_00000001',
    expected: 'deny',
  },
  {
    name: 'Unverified token claiming admin email cannot read quote requests',
    actor: 'unverifiedAdminEmail',
    operation: 'list',
    path: '/quoteRequests',
    expected: 'deny',
  },
  {
    name: 'Create with status=quoted is rejected',
    actor: 'anon',
    operation: 'create',
    path: '/quoteRequests/req_00000002',
    payload: { ...VALID_QUOTE, status: 'quoted' },
    expected: 'deny',
  },
  {
    name: 'Create with non-empty adminNotes is rejected',
    actor: 'anon',
    operation: 'create',
    path: '/quoteRequests/req_00000003',
    payload: { ...VALID_QUOTE, adminNotes: 'Pre-approved' },
    expected: 'deny',
  },
  {
    name: 'Create with empty images array is rejected',
    actor: 'anon',
    operation: 'create',
    path: '/quoteRequests/req_00000004',
    payload: { ...VALID_QUOTE, images: [] },
    expected: 'deny',
  },
  {
    name: 'Create with javascript/data URI in image url is rejected',
    actor: 'anon',
    operation: 'create',
    path: '/quoteRequests/req_00000005',
    payload: {
      ...VALID_QUOTE,
      images: [{ ...VALID_IMAGE, url: 'data:image/png;base64,AAAA' }],
    },
    expected: 'deny',
  },
  {
    name: 'Create with unexpected shadow field is rejected',
    actor: 'anon',
    operation: 'create',
    path: '/quoteRequests/req_00000006',
    payload: { ...VALID_QUOTE, isAdmin: true },
    expected: 'deny',
  },
  {
    name: 'Authorized admin can list quote requests',
    actor: 'admin',
    operation: 'list',
    path: '/quoteRequests',
    expected: 'allow',
  },
  {
    name: 'Authorized admin can update status and adminNotes only',
    actor: 'admin',
    operation: 'update',
    path: '/quoteRequests/req_00000001',
    payload: { status: 'under_review', adminNotes: 'Checking loom stock.', updatedAt: '<request.time>' },
    expected: 'allow',
  },
  {
    name: 'Authorized admin cannot mutate immutable createdAt or inquiryCode',
    actor: 'admin',
    operation: 'update',
    path: '/quoteRequests/req_00000001',
    payload: { inquiryCode: 'AC-99999999-ZZZZZZ', updatedAt: '<request.time>' },
    expected: 'deny',
  },
  {
    name: 'Non-admin cannot write their own /admins record',
    actor: 'nonAdmin',
    operation: 'create',
    path: '/admins/non-admin-uid',
    payload: { email: 'attacker@example.com', displayName: 'x', role: 'admin', createdAt: '<request.time>' },
    expected: 'deny',
  },
];
