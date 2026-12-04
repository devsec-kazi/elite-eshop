// Phase 0 Security Test Specification for Elite Convocation Firestore Rules
// Verified against DRAFT_firestore.rules and firestore.rules

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated product create', collection: 'products', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field on order create', collection: 'orders', op: 'create', extraField: 'isAdminApproved', expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed userId on order create', collection: 'orders', op: 'create', spoofedUid: true, expected: 'PERMISSION_DENIED' },
  { name: 'Pre-confirmed order status bypass', collection: 'orders', op: 'create', status: 'delivered', expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged createdAt timestamp', collection: 'orders', op: 'create', forgedTime: true, expected: 'PERMISSION_DENIED' },
  { name: 'Blanket order list scrape', collection: 'orders', op: 'list', unauthenticated: true, expected: 'PERMISSION_DENIED' },
  { name: 'OrderTracking collection list enumeration', collection: 'orderTracking', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned orderTracking write without batched order', collection: 'orderTracking', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized or invalid document ID on bulkQuotes', collection: 'bulkQuotes', op: 'create', invalidId: true, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user PII read on users/private/profile', collection: 'users/uid_B/private/profile', op: 'get', actor: 'uid_A', expected: 'PERMISSION_DENIED' },
  { name: 'Self-grant admin privilege escalation', collection: 'admins', op: 'create', actor: 'uid_A', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified admin email spoof', collection: 'products', op: 'update', emailVerified: false, expected: 'PERMISSION_DENIED' },
] as const;
