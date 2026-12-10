import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Ban,
  Building2,
  Cake,
  CheckCircle2,
  Clock,
  Landmark,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { EmployeeSector, MemberAccount } from '../types/payroll';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  authReady: boolean;
  firebaseUser: User | null;
  memberAccount: MemberAccount | null;
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: (
    draftName: string,
    draftBirthday: string,
    draftSector: EmployeeSector,
    draftClassification: string
  ) => Promise<void>;
  onSubmitMemberDetails: (
    fullName: string,
    birthday: string,
    sector: EmployeeSector,
    classification: string
  ) => Promise<void>;
  onRefreshStatus: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const GOV_CLASSIFICATIONS = [
  'Job Order (JO)',
  'Contract of Service (COS)',
  'Regular / Plantilla',
];

const PRIVATE_CLASSIFICATIONS = [
  'Monthly Paid Employee',
  'Daily Paid Employee',
  'Hourly Paid Employee',
];

const PERSONAL_CLASSIFICATIONS = [
  'Personal Finance / Non-Employee',
  'Freelancer / Side Hustle',
  'Student / Allowance',
  'Homemaker / Household Budget',
];

function getDefaultClassification(sector: EmployeeSector): string {
  if (sector === 'private') return PRIVATE_CLASSIFICATIONS[0];
  if (sector === 'personal') return PERSONAL_CLASSIFICATIONS[0];
  return GOV_CLASSIFICATIONS[0];
}

export const AuthGate: React.FC<AuthGateProps> = ({
  authReady,
  firebaseUser,
  memberAccount,
  authLoading,
  authError,
  onGoogleSignIn,
  onSubmitMemberDetails,
  onRefreshStatus,
  onSignOut,
}) => {
  const [fullName, setFullName] = useState(
    memberAccount?.fullName || firebaseUser?.displayName || ''
  );
  const [birthday, setBirthday] = useState(memberAccount?.birthday || '');
  const [sector, setSector] = useState<EmployeeSector>(
    memberAccount?.sector || 'private'
  );
  const [classification, setClassification] = useState<string>(
    memberAccount?.classification || 'Monthly Paid Employee'
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [editingPending, setEditingPending] = useState(false);
  const [infoModal, setInfoModal] = useState<'about' | 'privacy' | 'terms' | null>(null);

  useEffect(() => {
    if (memberAccount) {
      setFullName(memberAccount.fullName || firebaseUser?.displayName || '');
      setBirthday(memberAccount.birthday || '');
      const memSector = memberAccount.sector || 'government';
      setSector(memSector);
      setClassification(
        memberAccount.classification || getDefaultClassification(memSector)
      );
    } else if (firebaseUser?.displayName && !fullName) {
      setFullName(firebaseUser.displayName);
    }
  }, [memberAccount, firebaseUser]);

  const handleSectorChange = (nextSector: EmployeeSector) => {
    setSector(nextSector);
    setClassification(getDefaultClassification(nextSector));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#e4f0ff] via-[#f2f8ff] to-white p-6">
        <div className="w-full max-w-sm rounded-2xl bg-white border border-blue-200 p-7 text-center shadow-sm space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl royal-header-bar text-white flex items-center justify-center shadow-sm">
            <Wallet className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-display font-extrabold text-slate-900">
            SweldoFlow
          </h1>
          <p className="text-xs text-slate-600">
            Connecting to your synced payroll account...
          </p>
        </div>
      </div>
    );
  }

  const isDeactivated =
    Boolean(firebaseUser) &&
    Boolean(memberAccount) &&
    memberAccount?.accountActive === false;

  const handleMemberFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!birthday || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(birthday)) {
      setFormError('Please select your valid birthday.');
      return;
    }

    if (!firebaseUser) {
      await onGoogleSignIn(trimmedName, birthday, sector, classification);
    } else {
      await onSubmitMemberDetails(trimmedName, birthday, sector, classification);
      setEditingPending(false);
    }
  };

  const classificationOptions =
    sector === 'private'
      ? PRIVATE_CLASSIFICATIONS
      : sector === 'personal'
      ? PERSONAL_CLASSIFICATIONS
      : GOV_CLASSIFICATIONS;

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-b from-[#e4f0ff] via-[#f2f8ff] to-white text-slate-900">
      {/* Top Bar */}
      <header className="royal-header-bar text-white border-b border-blue-700/40 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight block leading-none">
                SweldoFlow
              </span>
              <span className="text-[11px] text-blue-100">
                Public, Private &amp; Personal Budget Planner
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold text-blue-100 hidden sm:inline">
              Protected Access &amp; Cross-Device Sync
            </span>
            <PWAInstallButton variant="header" />
          </div>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#b9d4ff] shadow-md overflow-hidden">
          <div className="royal-hero-panel text-white p-5 sm:p-6 space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {isDeactivated
                ? 'Account Deactivated'
                : !firebaseUser
                ? 'Sign In & Employee Registration'
                : !memberAccount
                ? 'Complete Your Employee Profile'
                : memberAccount.status === 'pending'
                ? 'Pending Admin Approval'
                : 'Access Request Status'}
            </h1>
            <p className="text-xs text-blue-100 leading-relaxed">
              {isDeactivated
                ? 'Your SweldoFlow employee account has been temporarily deactivated by an administrator.'
                : !firebaseUser
                ? 'Sign in with your Google email and select your employment sector so your payroll calculator, deductions, and budget stay synced across devices.'
                : !memberAccount
                ? 'Enter your full name, birthday, and employment sector so your administrator can assign your workspace access.'
                : memberAccount.status === 'pending'
                ? 'Your registration and employment sector details have been submitted. Please wait for an administrator to approve your account.'
                : 'Your previous access request was declined. Update your details and re-submit if needed.'}
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {(authError || formError) && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{formError || authError}</span>
              </div>
            )}

            {isDeactivated ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-900">
                  <div className="flex items-center gap-2 font-bold">
                    <Ban className="w-4 h-4 text-rose-600 shrink-0" />
                    Access Disabled
                  </div>
                  <p className="leading-relaxed text-rose-800">
                    Your account ({memberAccount?.email}) is currently inactive. Please contact your payroll or system administrator to reactivate your access.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onRefreshStatus}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Check Account Status
                </button>
              </div>
            ) : (
              <>
                {/* Case 1: Not signed in OR signed in without member profile OR editing rejected/pending */}
                {(!firebaseUser ||
                  !memberAccount ||
                  memberAccount.status === 'rejected' ||
                  editingPending) && (
                  <form onSubmit={handleMemberFormSubmit} className="space-y-4">
                    {firebaseUser && (
                      <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <Mail className="w-4 h-4 text-sky-700 shrink-0" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold uppercase text-slate-500">
                              Signed-In Google Email
                            </span>
                            <span className="font-bold text-slate-900 truncate block">
                              {firebaseUser.email}
                            </span>
                          </div>
                        </div>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      </div>
                    )}

                    {/* Employment Sector Selection */}
                    <div className="space-y-2">
                      <span className="block text-xs font-semibold text-slate-700">
                        Account Category / Employment Sector
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleSectorChange('government')}
                          className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                            sector === 'government'
                              ? 'border-blue-600 bg-blue-50/90 ring-2 ring-blue-500/30'
                              : 'border-sky-200 bg-white hover:bg-sky-50/50'
                          }`}
                        >
                          <Landmark
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              sector === 'government'
                                ? 'text-blue-700'
                                : 'text-slate-500'
                            }`}
                          />
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-slate-900">
                              Government
                            </span>
                            <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
                              Public Sector (JO / COS / Regular)
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSectorChange('private')}
                          className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                            sector === 'private'
                              ? 'border-blue-600 bg-blue-50/90 ring-2 ring-blue-500/30'
                              : 'border-sky-200 bg-white hover:bg-sky-50/50'
                          }`}
                        >
                          <Building2
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              sector === 'private'
                                ? 'text-blue-700'
                                : 'text-slate-500'
                            }`}
                          />
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-slate-900">
                              Private Company
                            </span>
                            <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
                              DOLE, SSS, Tax &amp; 13th Month
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSectorChange('personal')}
                          className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                            sector === 'personal'
                              ? 'border-emerald-600 bg-emerald-50/90 ring-2 ring-emerald-500/30'
                              : 'border-sky-200 bg-white hover:bg-sky-50/50'
                          }`}
                        >
                          <Wallet
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              sector === 'personal'
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          />
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-slate-900">
                              Personal Mode
                            </span>
                            <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
                              Non-Employee / Stamby Finance
                            </span>
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="gate-full-name"
                          className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                        >
                          <UserIcon className="w-3.5 h-3.5 text-sky-600" />
                          Employee Full Name
                        </label>
                        <input
                          id="gate-full-name"
                          type="text"
                          required
                          placeholder="e.g., Juan Dela Cruz"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-sky-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="gate-birthday"
                          className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                        >
                          <Cake className="w-3.5 h-3.5 text-sky-600" />
                          Birthday
                        </label>
                        <input
                          id="gate-birthday"
                          type="date"
                          required
                          value={birthday}
                          onChange={(e) => setBirthday(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-sky-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="gate-classification"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Employment Classification
                      </label>
                      <select
                        id="gate-classification"
                        value={classification}
                        onChange={(e) => setClassification(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-sky-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        {classificationOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    {!firebaseUser && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Click below to link your Google account for administrator verification and encrypted cloud sync.
                      </p>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={authLoading}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white royal-header-bar hover:opacity-95 disabled:opacity-60 rounded-xl shadow-xs transition-opacity"
                      >
                        <LogIn className="w-4 h-4" />
                        {authLoading
                          ? 'Connecting...'
                          : !firebaseUser
                          ? 'Sign In with Google & Request Access'
                          : memberAccount?.status === 'rejected'
                          ? 'Re-Submit for Admin Approval'
                          : editingPending
                          ? 'Save Updated Details'
                          : 'Submit for Admin Approval'}
                      </button>

                      {firebaseUser && editingPending && (
                        <button
                          type="button"
                          onClick={() => setEditingPending(false)}
                          className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                        >
                          Cancel
                        </button>
                      )}
                    </div>

                    {!firebaseUser && (
                      <div className="pt-3 border-t border-sky-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                        <div className="text-[11px] text-slate-600">
                          <span className="font-semibold text-slate-800 block">
                            Already approved?
                          </span>
                          Approved Google accounts enter directly.
                        </div>
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={() =>
                            onGoogleSignIn(
                              fullName,
                              birthday,
                              sector,
                              classification
                            )
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Quick Google Sign-In
                        </button>
                      </div>
                    )}
                  </form>
                )}

                {/* Case 2: Pending Approval Display */}
                {firebaseUser &&
                  memberAccount &&
                  memberAccount.status === 'pending' &&
                  !editingPending && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                            <Clock className="w-4 h-4 text-amber-600" />
                            Status: Waiting for Admin Approval
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-200 text-amber-900">
                            Pending
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                          <div>
                            <span className="text-[10px] text-amber-700 block">
                              Name
                            </span>
                            <span className="font-semibold text-slate-900">
                              {memberAccount.fullName}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-amber-700 block">
                              Birthday
                            </span>
                            <span className="font-mono font-semibold text-slate-900">
                              {memberAccount.birthday || 'Not set'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-amber-700 block">
                              Employment Sector
                            </span>
                            <span className="font-semibold text-slate-900">
                              {memberAccount.sector === 'private'
                                ? 'Private Company Employee'
                                : memberAccount.sector === 'personal'
                                ? 'Personal (Non-Employee / Stamby Mode)'
                                : 'Government Employee'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-amber-700 block">
                              Classification
                            </span>
                            <span className="font-semibold text-slate-900">
                              {memberAccount.classification || 'Standard'}
                            </span>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-[10px] text-amber-700 block">
                              Email
                            </span>
                            <span className="font-mono font-semibold text-slate-900 break-all">
                              {memberAccount.email}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        Once an administrator approves your account, this page will automatically unlock your assigned sector payroll workspace.
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={onRefreshStatus}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Check Approval Status
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPending(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl"
                        >
                          Edit Profile / Sector
                        </button>
                      </div>
                    </div>
                  )}
              </>
            )}

            {firebaseUser && (
              <div className="pt-3 border-t border-sky-100 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 truncate">
                  Signed in as {firebaseUser.email}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-sky-100 bg-white/85 py-4 px-4 sm:px-6 text-xs text-slate-600">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <span className="text-[11px] text-slate-500">
            © {new Date().getFullYear()} SweldoFlow · Developed by <strong className="text-slate-800">Mark Brian Angco</strong> · Protected under RA 10173 Privacy Principles
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setInfoModal('about')}
              className="hover:text-sky-700 hover:underline"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="hover:text-sky-700 hover:underline"
            >
              Privacy Act (RA 10173)
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('terms')}
              className="hover:text-sky-700 hover:underline"
            >
              Terms &amp; Agreement
            </button>
          </div>
        </div>
      </footer>

      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-sky-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="royal-header-bar text-white px-5 py-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold">
                {infoModal === 'about'
                  ? 'About SweldoFlow'
                  : infoModal === 'privacy'
                  ? 'Data Privacy Act (RA 10173) Protection'
                  : 'Terms of Use & User Agreement'}
              </h2>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-3 text-xs text-slate-600 leading-relaxed max-h-[75vh] overflow-y-auto">
              {infoModal === 'about' && (
                <>
                  <p>
                    <strong className="text-slate-900">SweldoFlow</strong> is an all-in-one Filipino payroll and personal money budgeting planner developed by <strong className="text-slate-900">Mark Brian Angco</strong>.
                  </p>
                  <p>
                    It supports three dedicated modes: <strong className="text-slate-900">Government Employee</strong> (JO/COS/Regular, CTO, OB, Quincenas &amp; Katapusan), <strong className="text-slate-900">Private Company Employee</strong> (DOLE Holiday Pay, SSS/PhilHealth/Pag-IBIG/BIR, 13th Month Pay), and <strong className="text-slate-900">Personal Money Manager (Non-Employee / Stamby Mode)</strong> for manual income, expenses, savings funds, emergency funds, and bank/e-wallet tracking.
                  </p>
                </>
              )}
              {infoModal === 'privacy' && (
                <>
                  <p>
                    In accordance with the <strong className="text-slate-900">Philippine Data Privacy Act of 2012 (Republic Act No. 10173)</strong>, your financial records are strictly isolated under your authenticated user account ID in Cloud Firestore and local browser storage.
                  </p>
                  <p>
                    Personal Money Manager transactions and registered bank/e-wallet entries are readable and writable <strong className="text-slate-900">only by you</strong>—administrators cannot view your private personal transactions. SweldoFlow never asks for or stores complete bank account numbers, ATM PINs, CVVs, passwords, or OTPs.
                  </p>
                </>
              )}
              {infoModal === 'terms' && (
                <>
                  <p>
                    By signing in and using SweldoFlow, you acknowledge that all payroll figures, tax calculations, and budget forecasts are personal planning estimates. Always verify official compensation against employer payslips or bank statements.
                  </p>
                  <p>
                    SweldoFlow is an independent personal budgeting application developed by <strong className="text-slate-900">Mark Brian Angco</strong> and is not affiliated with or connected to any bank or government agency.
                  </p>
                </>
              )}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
