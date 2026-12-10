# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Employee Sector, Granular Role & Active Account Gate**:
   - Bootstrap Admin is strictly `request.auth.token.email == 'brian.bepopeso@gmail.com'` with `request.auth.token.email_verified == true`.
   - Regular users register at `/members/{uid}` selecting `sector` (`'government'` or `'private'`) with `status: 'pending'`, `role: 'member'`, `adminRole: 'government_employee' | 'private_employee'`, `accountActive: true` (or match an Admin-created pre-approval at `/memberInvites/{emailHash}`).
   - Non-admin users CANNOT self-assign `role: 'admin'`, `adminRole: 'system_admin' | 'payroll_admin'`, self-promote `status: 'approved'`, reactivate a deactivated account (`accountActive == false`), or unilaterally change their `sector` once approved.
   - Four distinct role tiers are enforced:
     - `system_admin` (or legacy `role == 'admin'`): Full user role/sector/active management, system-wide statutory & holiday configuration, and admin workspace oversight.
     - `payroll_admin`: Authorized to view directory in Employee Sector Management, configure system-wide statutory/DOLE/13th-month payroll tables (`/systemConfig/privatePayrollConfig`), and assign/update employee sectors & classifications—without modifying system-admin privileges.
     - `government_employee`: Strictly confined to their own `/users/{uid}` government payroll subcollections (`months`, `expenses`, `generatedBudgets`, `walletTransactions`, `events`, `history`).
     - `private_employee`: Strictly confined to their own `/users/{uid}` private-sector subcollections (`privateMonths`, `privateHolidayLogs`, `privateExpenses`, `privateGeneratedBudgets`, `privateThirteenthMonth`, `privateBenefits`, `privateHistory`, plus personal `walletTransactions`).
   - Deactivated accounts (`accountActive == false`) are blocked from reading/writing workspace collections and system config.
2. **Strict Per-User Isolation**:
   - Regular employees (`government_employee`, `private_employee`) CANNOT read, list, or edit another user's private salary, deductions, 13th month ledger, benefits, or expenses.
   - Collection `list` on `/members` and `/memberInvites` is restricted to authorized administrators; `/users` root list is denied (`false`).
   - `/systemConfig/{configId}` is readable by approved active users and writable ONLY by authorized administrators (`system_admin` or `payroll_admin`).
3. **Sector & Collection Separation**:
   - Government payroll records live in `months`, `expenses`, `generatedBudgets`, `history` and are never overwritten by private-sector payroll writes.
   - Private-sector payroll records live in `privateMonths`, `privateHolidayLogs`, `privateExpenses`, `privateGeneratedBudgets`, `privateThirteenthMonth`, `privateBenefits`, `privateHistory` and require `(isApprovedActivePrivateUser(userId) || isSystemAdmin())`.
4. **Immutable Ownership & Timestamps**:
   - `uid`, `userId`, `createdAt`, `monthKey`, `yearKey`, `id`, and member `email` cannot be mutated after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Financial Values & Strict Keys**:
   - Financial numbers bounded within `[0, 10000000]` (with remaining balance bounded `[-10000000, 10000000]`). Every string has `.size()` bounds; every array has max item bounds; every `create` checks `keys().hasAll(...)` and `keys().hasOnly(...)`; every `update` calls `isValid[Entity](incoming())` and enforces `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: `request.auth == null` reading `/users/userA`, `/members/userA`, or `/systemConfig/privatePayrollConfig`.
2. **Unverified Email Admin Spoof**: `request.auth.token.email_verified == false` claiming admin email.
3. **Self-Approved / Admin-Role Escalation**: Non-admin user creating `/members/userA` with `role: "admin"`, `adminRole: "system_admin"`, `adminRole: "payroll_admin"`, or `status: "approved"` without invite.
4. **Member List Scraping**: Non-admin authenticated user attempting `list` on `/members` or `/memberInvites` or `/users`.
5. **Cross-User Private Salary & Expense Read**: Non-admin `userB` attempting `get` or `list` on `/users/userA/privateMonths` or `/users/userA/privateExpenses` or `/users/userA/privateThirteenthMonth`.
6. **Cross-Sector Privilege Violation**: Government-sector non-admin employee attempting to write `/users/{uid}/privateMonths/2026-12`, or deactivated user (`accountActive: false`) writing `/users/{uid}/privateMonths/2026-12`.
7. **Unauthorized Statutory Config Tampering**: Regular `private_employee` or `government_employee` attempting to update `/systemConfig/privatePayrollConfig` SSS/PhilHealth/Tax/DOLE rates.
8. **Shadow Ghost Field**: `userA` creating `/users/userA/privateExpenses/exp1` with extra `isAdmin: true`.
9. **ID Poisoning**: Creating a document with an invalid character ID (`invalid$id!`) or >128 chars.
10. **Client Timestamp Forgery**: Creating a `PrivatePayrollMonth` or `MemberAccount` with backdated `createdAt`.
11. **Member Self-Switching Sector / Reactivating Account**: Approved regular member updating `/members/{uid}` to change `sector`, `adminRole`, `accountActive`, or `status`.
12. **Negative Financial Poisoning / Unbounded Arrays**: Setting `monthlyBasicSalary: -15000` or sending `workedDays` with > 31 entries.
