# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Authenticated & Verified Staff Only**: Every read and write requires an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`) who is either the bootstrapped administrator (`kumaratheesan@gmail.com`), listed in `/admins/{uid}`, or has an active `/users/{uid}` document (`active == true`, `role in ['admin', 'officer']`).
2. **Prevent Self-Assigned Admin Privileges**: A regular user creating their own `/users/{uid}` profile cannot assign `role: 'admin'` unless they are already verified as the bootstrapped admin or present in `/admins/{uid}`. Officers cannot modify their own `role` or `active` flag.
3. **Referential Integrity on Beneficiaries**: Creating or updating a beneficiary requires that both `gnDivisionId` (in `/gnDivisions/`) and `equipmentId` (in `/equipmentTypes/`) exist.
4. **Stock Non-Negativity & Atomic Distribution**: Equipment `availableStock` must never drop below `0`, and `availableStock == totalReceived - totalIssued`. Equipment receipt/issue transactions cannot have `quantity <= 0` and must reference an existing `equipmentId`.
5. **Terminal State & Audit Immutability**: `auditLogs` and `equipmentTransactions` and `beneficiaries/{id}/history` are append-only (no client updates/deletes except admin restore cleanup if ever needed; audit logs are strictly immutable). Once a beneficiary application reaches `Equipment Issued`, non-admin officers cannot arbitrarily regress its status; only administrators can correct terminal records.
6. **Temporal Integrity**: All `createdAt` fields must equal `request.time` on creation and remain immutable on update; all `updatedAt` fields must equal `request.time`.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Unauthenticated List Read**: Unauthenticated client lists `/beneficiaries` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: User with `email: 'kumaratheesan@gmail.com'` and `email_verified: false` tries to read `/users` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Escalation**: Non-admin officer creates `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Beneficiary**: Officer creates `/beneficiaries/b1` with extra ghost key `isApprovedByMinister: true` -> `PERMISSION_DENIED`.
5. **Negative Stock Manipulation**: Officer updates `/equipmentTypes/eq1` setting `availableStock: -5` -> `PERMISSION_DENIED`.
6. **Orphaned Beneficiary Creation**: Officer creates `/beneficiaries/b2` referencing non-existent `gnDivisionId: 'fake_div'` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Officer creates `/beneficiaries/b3` with backdated `createdAt: '2020-01-01'` instead of `request.time` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Client writes to `/beneficiaries/${'a'.repeat(500)}` or invalid characters `../admin` -> `PERMISSION_DENIED`.
9. **Audit Log Tampering**: Officer attempts to delete or update `/auditLogs/log1` -> `PERMISSION_DENIED`.
10. **PII Cross-User Read**: Regular officer attempts `get` on another officer's `/users/{otherUid}` -> `PERMISSION_DENIED`.
11. **Non-Admin Delete Beneficiary**: Officer with `role: 'officer'` attempts to delete `/beneficiaries/b1` -> `PERMISSION_DENIED`.
12. **Terminal State Bypass by Officer**: Officer attempts to update a beneficiary whose existing `status == 'Equipment Issued'` back to `'Applied'` -> `PERMISSION_DENIED`.
