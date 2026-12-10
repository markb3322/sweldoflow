/**
 * Security Rules Dirty Dozen Verification Suite
 * Validates that every adversarial payload violates the Eight Pillars and yields PERMISSION_DENIED.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated read on /users/userA, /members/userA, and /systemConfig/privatePayrollConfig',
    auth: null,
    operation: 'get',
    path: '/systemConfig/privatePayrollConfig',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified admin email spoof attempt',
    auth: {
      uid: 'spoofAdmin',
      token: { email: 'brian.bepopeso@gmail.com', email_verified: false },
    },
    operation: 'list',
    path: '/members',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Non-admin member self-escalation to role=admin, adminRole=payroll_admin, or status=approved without invite',
    auth: {
      uid: 'userA',
      token: { email: 'usera@gmail.com', email_verified: true },
    },
    operation: 'create',
    path: '/members/userA',
    payload: { uid: 'userA', role: 'admin', adminRole: 'payroll_admin', status: 'approved', sector: 'private' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Non-admin member directory list scraping on /members',
    auth: {
      uid: 'userA',
      token: { email: 'usera@gmail.com', email_verified: true },
    },
    operation: 'list',
    path: '/members',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Cross-user private salary & 13th month read by non-admin userB',
    auth: {
      uid: 'userB',
      token: { email: 'userb@gmail.com', email_verified: true },
    },
    operation: 'list',
    path: '/users/userA/privateMonths',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Deactivated or government-sector user attempting write to privateMonths',
    auth: {
      uid: 'govUser',
      token: { email: 'gov@gmail.com', email_verified: true },
    },
    operation: 'create',
    path: '/users/govUser/privateMonths/2026-12',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Regular employee tampering with system statutory rates in /systemConfig/privatePayrollConfig',
    auth: {
      uid: 'privUser',
      token: { email: 'priv@gmail.com', email_verified: true },
    },
    operation: 'update',
    path: '/systemConfig/privatePayrollConfig',
    payload: { effectiveDate: '2026-01-01' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Shadow ghost field isAdmin: true on PrivateExpenseItem',
    auth: {
      uid: 'userA',
      token: { email: 'usera@gmail.com', email_verified: true },
    },
    operation: 'create',
    path: '/users/userA/privateExpenses/exp1',
    payload: { id: 'exp1', userId: 'userA', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. ID poisoning with invalid characters',
    auth: {
      uid: 'userA',
      token: { email: 'usera@gmail.com', email_verified: true },
    },
    operation: 'create',
    path: '/users/userA/privateExpenses/invalid$id!',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Backdated createdAt timestamp forgery',
    auth: {
      uid: 'userA',
      token: { email: 'usera@gmail.com', email_verified: true },
    },
    operation: 'create',
    path: '/users/userA/privateMonths/2026-12',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Approved regular member attempting to self-switch sector or reactivate account',
    auth: {
      uid: 'userA',
      token: { email: 'usera@gmail.com', email_verified: true },
    },
    operation: 'update',
    path: '/members/userA',
    payload: { sector: 'private', accountActive: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Negative monthlyBasicSalary or unbounded workedDays > 31 items',
    auth: {
      uid: 'userA',
      token: { email: 'usera@gmail.com', email_verified: true },
    },
    operation: 'update',
    path: '/users/userA/privateMonths/2026-12',
    payload: {
      monthlyBasicSalary: -15000,
      workedDays: Array.from({ length: 100 }, (_, i) => i + 1),
    },
    expected: 'PERMISSION_DENIED',
  },
];
