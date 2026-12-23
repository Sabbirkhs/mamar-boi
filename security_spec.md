# Security Specification — Dhushor Prishtha (ধূসর পৃষ্ঠা)

## 1. Data Invariants
1. **Admin Authority**: Only verified Google Sign-In users whose email matches the configured admin email (`sabibirahmed9@gmail.com` with `email_verified == true`) or who have a document in `/admins/{uid}` may create/edit/delete catalog items, `site_settings`, `pdf_secrets`, `pdf_codes`, `orders` status, or read `pdf_code_logs` / all `orders`.
2. **Premium PDF URL Isolation**: Premium PDF real URLs exist ONLY in `/pdf_secrets/{pdfId}` (admin-only read/write) and encrypted in `/pdf_codes/{codeHash}` (lookup only by exact SHA-256 hash `get`, never `list` by non-admins).
3. **Order PII Protection**: Customer phone numbers and addresses in `/orders/{orderId}` can be created by signed-in verified users (`userUid == request.auth.uid`, `status == 'pending'`, `createdAt == request.time`), and read ONLY by the owner or an admin.
4. **Temporal & Schema Integrity**: Every create validates required keys (`hasAll`), allowed keys (`hasOnly`), string `.size()` bounds, array bounds, `isValidId()` on doc IDs, and `request.time` on `createdAt`/`updatedAt`.
5. **Like Increment Guard**: Signed-in verified users may only increment `likesCount` by exactly `+1` and update `updatedAt == request.time` on `stories`, `books`, `pdfs`, and `quotes`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: `{ auth: { email: 'sabibirahmed9@gmail.com', email_verified: false } }` reading `/pdf_secrets/doc1`.
2. **Non-Admin Premium Secret Read**: Standard signed-in user reading `/pdf_secrets/doc1`.
3. **Purchase Code Enumeration**: Standard user calling `list` on `/pdf_codes`.
4. **Shadow Field Injection on Story**: Admin or user creating `/stories/s1` with ghost field `{ ..., isAdmin: true }`.
5. **ID Poisoning**: Creating `/stories/../../etc/passwd` or a 200-char doc ID.
6. **Negative / Arbitrary Like Manipulation**: Non-admin updating `/stories/s1` with `{ likesCount: 99999, updatedAt: request.time }`.
7. **Order Status Shortcutting**: Non-admin creating `/orders/o1` with `{ ..., status: 'delivered' }`.
8. **Order PII Harvesting**: Non-admin user calling `list` on `/orders` without `where('userUid', '==', auth.uid)` or reading another user's order.
9. **Comment Identity Spoofing**: Signed-in user creating `/comments/c1` with `authorUid: 'someone-else'`.
10. **Client Timestamp Forgery**: Creating `/stories/s1` with backdated `createdAt`.
11. **Oversized Array Injection**: Creating `/videos/v1` with `playlistItems` array > 50 elements.
12. **Self-Assigned Admin Role**: Signed-in user writing `/admins/{ownUid}` with `{ role: 'admin' }`.
