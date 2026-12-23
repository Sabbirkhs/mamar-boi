// Payload-First Security Test Specification (Dirty Dozen Verification)
// Reference specification matching security_spec.md and firestore.rules

export const DIRTY_DOZEN_CASES = [
  { name: 'Unverified admin email spoof on pdf_secrets', collection: 'pdf_secrets', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Standard user reading pdf_secrets', collection: 'pdf_secrets', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Standard user listing pdf_codes', collection: 'pdf_codes', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field injection on stories create', collection: 'stories', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Path variable ID poisoning on stories', collection: 'stories', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Arbitrary likesCount jump on stories update', collection: 'stories', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin creating order with terminal status delivered', collection: 'orders', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin listing other users orders', collection: 'orders', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Comment authorUid spoofing', collection: 'comments', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Backdated createdAt timestamp forgery', collection: 'stories', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized playlistItems array > 50', collection: 'videos', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Self-assigned admin privilege escalation', collection: 'admins', op: 'create', expected: 'PERMISSION_DENIED' },
] as const;
