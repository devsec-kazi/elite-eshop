# Security Specification — Elite Convocation Firestore Rules

## 1. Data Invariants
1. Public catalog collections (`products`, `universities`, `banners`) are read-only for shoppers and writable exclusively by verified Admins.
2. `coupons/{couponCode}` allows single-document `get` by exact code for checkout validation, while `list` and writes are restricted to Admins.
3. `orders/{orderId}` contains customer PII (`customerName`, `phone`, `address`). `get` and `list` are strictly restricted to the owning authenticated user (`resource.data.userId == request.auth.uid`) or an Admin (`isAdmin()`). Unauthenticated users can create an order with `userId == null`, initial `status == 'pending'`, initial `paymentStatus` in `['unverified', 'cod_due']`, and server timestamp `request.time`.
4. `orderTracking/{trackingKey}` stores zero PII and requires an atomic `existsAfter(/databases/$(database)/documents/orders/$(incoming().orderId))` check on create. `allow list: if false;` prevents order scraping; `get` requires knowing the exact `trackingKey` (`EC1042_017XXXXXXXX`).
5. `bulkQuotes/{quoteId}` allows institutional quote submission with `status == 'new'` and `createdAt == request.time`, readable/updatable only by Admins.
6. `users/{userId}` and `users/{userId}/private/profile` enforce strict owner-or-admin isolation and prevent self-assigned roles.
7. Every `is string` check enforces `.size()` upper bounds, and all IDs match `^[a-zA-Z0-9_\-]+$`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Product Mutation**: Anonymous write to `/products/du-bachelor-set`.
2. **Ghost Field Injection on Order**: Order creation payload including extra key `isAdminApproved: true`.
3. **Spoofed UserId on Order**: Signed-in user `uid_A` creating `/orders/EC9999` with `userId: "uid_B"`.
4. **Pre-Confirmed Order Status**: Creating `/orders/EC9998` with `status: "delivered"` or `paymentStatus: "verified"`.
5. **Client Timestamp Forgery**: Creating `/orders/EC9997` with arbitrary past `createdAt` instead of `request.time`.
6. **Blanket Order List Scraping**: Unauthenticated or non-owner `list` query on `/orders`.
7. **Blanket OrderTracking Enumeration**: `list` query on `/orderTracking`.
8. **Orphaned OrderTracking Write**: Creating `/orderTracking/EC9996_01711111111` without a batched `/orders/EC9996` write.
9. **Oversized ID Poisoning**: Creating `/bulkQuotes/` with a 300-char ID or invalid characters (`../admin`).
10. **PII Leak on User Private Profile**: `uid_A` reading `/users/uid_B/private/profile`.
11. **Privilege Escalation**: Authenticated customer writing `/admins/uid_A`.
12. **Unverified Admin Email Spoof**: User with `email: "eliteconvocation@gmail.com"` and `email_verified: false` attempting `/products` write.
