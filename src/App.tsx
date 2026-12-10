import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Box,
  Briefcase,
  Building2,
  Calculator,
  Calendar,
  Clock,
  CreditCard,
  FileText,
  Gift,
  HeartHandshake,
  Landmark,
  LayoutDashboard,
  Menu,
  PiggyBank,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  EmployeeSector,
  ExpenseItem,
  GeneratedBudgetRecord,
  GlobalBenefitsConfig,
  ImportantEvent,
  MemberAccount,
  MemberInvite,
  MemberRole,
  PayrollHistoryRecord,
  PayrollMonthState,
  PayrollScope,
  PersonalAccountTarget,
  PersonalBankAccount,
  PersonalMoneyTransaction,
  PrivateBenefitsProfile,
  PrivateExpenseItem,
  PrivateGeneratedBudgetRecord,
  PrivateHolidayDayEntry,
  PrivatePaydayScope,
  PrivatePayrollHistoryRecord,
  PrivatePayrollMonthState,
  PrivateThirteenthMonthRecord,
  SystemPrivatePayrollConfig,
  UserPermissionRole,
  UserSavingsProfile,
  WalletTransaction,
} from './types/payroll';
import {
  auth,
  db,
  isBootstrapAdminEmail,
  signInWithGmail,
  signOutAccount,
} from './firebase';
import {
  calculateMonthlyBudget,
  createDefaultMonthState,
  dedupeExpenseItems,
  EMPLOYMENT_TYPE_LABELS,
  formatPeso,
  getDaysInMonth,
  getMonthKey,
  MONTH_NAMES,
} from './utils/payrollEngine';
import {
  adminDeleteMember,
  adminDeleteMemberInvite,
  adminUpdateMember,
  adminUpsertMemberInvite,
  clearAllLocalData,
  clearLegacyUnscopedLocalData,
  DEFAULT_BENEFITS_CONFIG,
  deleteAllUserCloudData,
  deleteCloudGeneratedBudget,
  deleteCloudHistoryRecord,
  deleteCloudImportantEvent,
  deleteCloudMonth,
  deleteCloudWalletTransaction,
  deleteLocalMonth,
  ensureUserProfileDoc,
  fetchAllCloudExpensesByMonth,
  fetchAllCloudGeneratedBudgets,
  fetchAllCloudImportantEvents,
  fetchAllCloudMonths,
  fetchAllCloudWalletTransactions,
  fetchCloudHistory,
  fetchMemberAccount,
  fetchMyInviteByEmail,
  listAllLocalMonths,
  listAllMemberInvites,
  listAllMembers,
  loadGeneratedBudgets,
  loadImportantEvents,
  loadLocalBenefits,
  loadLocalHistory,
  loadLocalMonth,
  loadLocalMonthExpenses,
  loadLocalSavings,
  loadWalletTransactions,
  readLegacyUnscopedLocalData,
  saveCloudGeneratedBudget,
  saveCloudHistoryRecord,
  saveCloudImportantEvent,
  saveCloudMonth,
  saveCloudWalletTransaction,
  saveGeneratedBudgets,
  saveImportantEvents,
  saveLocalBenefits,
  saveLocalHistory,
  saveLocalMonth,
  saveLocalMonthExpenses,
  saveLocalSavings,
  saveWalletTransactions,
  setActiveStorageUser,
  submitMemberRegistration,
  syncMonthExpensesToCloud,
  updateCloudSavingsAndBenefits,
} from './utils/storageSync';
import {
  buildDefaultPrivateHolidayEntries,
  calculatePrivateBudgetByScope,
  calculatePrivateSalary,
  calculateThirteenthMonthSummary,
  createDefaultPrivateBenefitsProfile,
  createDefaultPrivateMonthState,
  createDefaultThirteenthMonthRecord,
  DEFAULT_SYSTEM_PRIVATE_CONFIG,
} from './utils/privatePayrollEngine';
import {
  deleteCloudPrivateGeneratedBudget,
  deleteCloudPrivateHistory,
  fetchAllCloudPrivateExpensesByMonth,
  fetchAllCloudPrivateGeneratedBudgets,
  fetchAllCloudPrivateHolidayLogs,
  fetchAllCloudPrivateHistory,
  fetchAllCloudPrivateMonths,
  fetchCloudPrivateBenefits,
  fetchCloudPrivateThirteenthMonth,
  fetchSystemPrivatePayrollConfig,
  loadLocalPrivateBenefits,
  loadLocalPrivateConfig,
  loadLocalPrivateExpenses,
  loadLocalPrivateGeneratedBudgets,
  loadLocalPrivateHolidayLog,
  loadLocalPrivateHistory,
  loadLocalPrivateMonth,
  loadLocalPrivateThirteenth,
  saveCloudPrivateBenefits,
  saveCloudPrivateGeneratedBudget,
  saveCloudPrivateHolidayLog,
  saveCloudPrivateHistory,
  saveCloudPrivateMonth,
  saveCloudPrivateThirteenthMonth,
  saveLocalPrivateBenefits,
  saveLocalPrivateConfig,
  saveLocalPrivateExpenses,
  saveLocalPrivateGeneratedBudgets,
  saveLocalPrivateHolidayLog,
  saveLocalPrivateHistory,
  saveLocalPrivateMonth,
  saveLocalPrivateThirteenth,
  saveSystemPrivatePayrollConfig,
  syncPrivateMonthExpensesToCloud,
} from './utils/privateStorageSync';
import {
  clearLocalPersonalMoneyData,
  deleteAllCloudPersonalMoneyData,
  deleteCloudPersonalBankAccount,
  deleteCloudPersonalTransaction,
  fetchAllCloudPersonalBankAccounts,
  fetchAllCloudPersonalTransactions,
  loadLocalPersonalBankAccounts,
  loadLocalPersonalTransactions,
  saveCloudPersonalBankAccount,
  saveCloudPersonalTransaction,
  saveLocalPersonalBankAccounts,
  saveLocalPersonalTransactions,
} from './utils/personalStorageSync';
import { getTodayDateKey, roundPeso } from './utils/personalMoneyEngine';
import { AuthGate } from './components/AuthGate';
import { ClassicBudgetChart } from './components/ClassicBudgetChart';
import { DashboardCharts } from './components/DashboardCharts';
import type { AboutSectionTab } from './components/AboutGuidePanel';
import type { PersonalSubTab } from './components/PersonalMoneyManager';
import { BudgetResultStrip } from './components/BudgetResultStrip';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  readSyncMeta,
  recordAutoSaveSnapshot,
  useOnlineStatus,
} from './hooks/usePWAInstall';

const Budget3DScene = lazy(() =>
  import('./components/Budget3DScene').then((m) => ({ default: m.Budget3DScene }))
);
const PayrollCalendar = lazy(() =>
  import('./components/PayrollCalendar').then((m) => ({
    default: m.PayrollCalendar,
  }))
);
const ExpensePlanner = lazy(() =>
  import('./components/ExpensePlanner').then((m) => ({
    default: m.ExpensePlanner,
  }))
);
const SavingsDashboard = lazy(() =>
  import('./components/SavingsDashboard').then((m) => ({
    default: m.SavingsDashboard,
  }))
);
const BondpaperReport = lazy(() =>
  import('./components/BondpaperReport').then((m) => ({
    default: m.BondpaperReport,
  }))
);
const SettingsPanel = lazy(() =>
  import('./components/SettingsPanel').then((m) => ({
    default: m.SettingsPanel,
  }))
);
const YearlyBalanceSummary = lazy(() =>
  import('./components/YearlyBalanceSummary').then((m) => ({
    default: m.YearlyBalanceSummary,
  }))
);
const WalletPanel = lazy(() =>
  import('./components/WalletPanel').then((m) => ({ default: m.WalletPanel }))
);
const ReceiptModal = lazy(() =>
  import('./components/ReceiptModal').then((m) => ({ default: m.ReceiptModal }))
);
const AboutGuidePanel = lazy(() =>
  import('./components/AboutGuidePanel').then((m) => ({
    default: m.AboutGuidePanel,
  }))
);
const AdminMemberExpenses = lazy(() =>
  import('./components/AdminMemberExpenses').then((m) => ({
    default: m.AdminMemberExpenses,
  }))
);
const PrivateEmployeeDashboard = lazy(() =>
  import('./components/PrivateEmployeeDashboard').then((m) => ({
    default: m.PrivateEmployeeDashboard,
  }))
);
const PrivatePayrollWorkspace = lazy(() =>
  import('./components/PrivatePayrollWorkspace').then((m) => ({
    default: m.PrivatePayrollWorkspace,
  }))
);
const PrivateHolidayPayManager = lazy(() =>
  import('./components/PrivateHolidayPayManager').then((m) => ({
    default: m.PrivateHolidayPayManager,
  }))
);
const PrivateThirteenthMonthPage = lazy(() =>
  import('./components/PrivateThirteenthMonthPage').then((m) => ({
    default: m.PrivateThirteenthMonthPage,
  }))
);
const PrivateBenefitsTracker = lazy(() =>
  import('./components/PrivateBenefitsTracker').then((m) => ({
    default: m.PrivateBenefitsTracker,
  }))
);
const PrivateBudgetPlanner = lazy(() =>
  import('./components/PrivateBudgetPlanner').then((m) => ({
    default: m.PrivateBudgetPlanner,
  }))
);
const PrivateReportsPage = lazy(() =>
  import('./components/PrivateReportsPage').then((m) => ({
    default: m.PrivateReportsPage,
  }))
);
const PrivateWalletPanel = lazy(() =>
  import('./components/PrivateWalletPanel').then((m) => ({
    default: m.PrivateWalletPanel,
  }))
);
const AdminSectorManagement = lazy(() =>
  import('./components/AdminSectorManagement').then((m) => ({
    default: m.AdminSectorManagement,
  }))
);
const PersonalMoneyManager = lazy(() =>
  import('./components/PersonalMoneyManager').then((m) => ({
    default: m.PersonalMoneyManager,
  }))
);

const TabLoadingFallback = () => (
  <div className="glass-panel rounded-2xl p-8 text-center text-xs font-medium text-slate-500">
    Loading section...
  </div>
);

type TabKey =
  | 'dashboard'
  | 'calendar'
  | 'expenses'
  | 'savings'
  | 'wallet'
  | 'reports'
  | 'private_dashboard'
  | 'private_payroll'
  | 'private_holidays'
  | 'private_13th'
  | 'private_benefits'
  | 'private_budget'
  | 'private_wallet'
  | 'private_reports'
  | 'personal_dashboard'
  | 'personal_income'
  | 'personal_expenses'
  | 'personal_wallet'
  | 'personal_banks'
  | 'personal_reports'
  | 'admin_expenses'
  | 'admin_sectors'
  | 'about'
  | 'settings';

export default function App() {
  const now = new Date();
  const initialYear = now.getFullYear();
  const initialMonth = now.getMonth() + 1;

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [aboutSection, setAboutSection] = useState<AboutSectionTab>('overview');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [chartMode, setChartMode] = useState<'3d' | 'classic'>('classic');
  const [payrollScope, setPayrollScope] = useState<PayrollScope>('whole_month');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [monthState, setMonthState] = useState<PayrollMonthState>(() =>
    createDefaultMonthState(initialYear, initialMonth, 470, 'job_order')
  );

  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);

  const [savings, setSavings] = useState<UserSavingsProfile>({
    savingsTarget: 10000,
    accumulatedSavings: 2500,
    emergencyFund: 1500,
    monthlySavingsAllocation: 2000,
    monthlyEmergencyAllocation: 1000,
  });

  const [history, setHistory] = useState<PayrollHistoryRecord[]>([]);

  const [generatedBudgets, setGeneratedBudgets] = useState<
    GeneratedBudgetRecord[]
  >([]);

  const [savedMonths, setSavedMonths] = useState<PayrollMonthState[]>([]);

  const [benefitsConfig, setBenefitsConfig] = useState<GlobalBenefitsConfig>(
    DEFAULT_BENEFITS_CONFIG
  );

  const [importantEvents, setImportantEvents] = useState<ImportantEvent[]>([]);

  const [walletTransactions, setWalletTransactions] = useState<
    WalletTransaction[]
  >([]);

  const [isDashboardReceiptOpen, setIsDashboardReceiptOpen] = useState(false);

  // Firebase Auth, Member Approval & Cloud Sync State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [memberAccount, setMemberAccount] = useState<MemberAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastCloudSyncIso, setLastCloudSyncIso] = useState<string | null>(null);
  const [membersList, setMembersList] = useState<MemberAccount[]>([]);
  const [memberInvites, setMemberInvites] = useState<MemberInvite[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [adminSelectedMemberUid, setAdminSelectedMemberUid] = useState<string | null>(null);
  const [adminSectorWorkspaceView, setAdminSectorWorkspaceView] =
    useState<EmployeeSector>('government');

  // Private Sector Payroll & Budget State
  const [systemPrivateConfig, setSystemPrivateConfig] =
    useState<SystemPrivatePayrollConfig>(() => loadLocalPrivateConfig());
  const [privateMonthState, setPrivateMonthState] =
    useState<PrivatePayrollMonthState>(() =>
      createDefaultPrivateMonthState(initialYear, initialMonth, '', '', 20000)
    );
  const [privateHolidayEntries, setPrivateHolidayEntries] = useState<
    PrivateHolidayDayEntry[]
  >(() =>
    buildDefaultPrivateHolidayEntries(initialYear, initialMonth, [0, 6])
  );
  const [privateThirteenth, setPrivateThirteenth] =
    useState<PrivateThirteenthMonthRecord>(() =>
      createDefaultThirteenthMonthRecord(initialYear, 20000)
    );
  const [privateBenefits, setPrivateBenefits] = useState<PrivateBenefitsProfile>(
    () => createDefaultPrivateBenefitsProfile()
  );
  const [privateExpenses, setPrivateExpenses] = useState<PrivateExpenseItem[]>(
    []
  );
  const [privateGeneratedBudgets, setPrivateGeneratedBudgets] = useState<
    PrivateGeneratedBudgetRecord[]
  >([]);
  const [privateHistory, setPrivateHistory] = useState<
    PrivatePayrollHistoryRecord[]
  >([]);

  // Personal Money Manager (Non-Employee / Stamby Mode) State
  const [personalTransactions, setPersonalTransactions] = useState<
    PersonalMoneyTransaction[]
  >([]);
  const [personalBankAccounts, setPersonalBankAccounts] = useState<
    PersonalBankAccount[]
  >([]);

  const pendingDraftRef = useRef<{
    fullName: string;
    birthday: string;
    sector: EmployeeSector;
    classification: string;
  }>({
    fullName: '',
    birthday: '',
    sector: 'private',
    classification: 'Monthly Paid Employee',
  });
  const isCloudHydratedRef = useRef(false);
  const isHydratingRef = useRef(false);
  const lastFocusSyncMsRef = useRef(0);
  const lastMonthSyncHashRef = useRef('');
  const lastExpensesSyncHashRef = useRef('');
  const lastProfileSyncHashRef = useRef('');
  const lastPrivMonthSyncHashRef = useRef('');
  const lastPrivHolSyncHashRef = useRef('');
  const lastPrivExpSyncHashRef = useRef('');
  const lastPriv13thSyncHashRef = useRef('');
  const lastPrivBenefitsSyncHashRef = useRef('');
  const lastHydratedSlicesRef = useRef({
    months: '',
    expensesMap: '',
    budgets: '',
    wallet: '',
    events: '',
    history: '',
    savings: '',
    benefits: '',
  });
  const activeMonthKeyRef = useRef(monthState.monthKey);
  activeMonthKeyRef.current = monthState.monthKey;
  const activePrivMonthKeyRef = useRef(privateMonthState.monthKey);
  activePrivMonthKeyRef.current = privateMonthState.monthKey;
  const activePrivYearRef = useRef(privateThirteenth.year);
  activePrivYearRef.current = privateThirteenth.year;

  const isOnline = useOnlineStatus();

  const isSystemAdmin = Boolean(
    firebaseUser &&
      (memberAccount?.role === 'admin' ||
        memberAccount?.adminRole === 'system_admin' ||
        isBootstrapAdminEmail(firebaseUser.email))
  );
  const isPayrollAdmin = Boolean(
    isSystemAdmin || (firebaseUser && memberAccount?.adminRole === 'payroll_admin')
  );
  const isAdminUser = isSystemAdmin;
  const isAccountActive = memberAccount?.accountActive !== false;
  const isApprovedSession = Boolean(
    firebaseUser && memberAccount?.status === 'approved' && isAccountActive
  );
  const userAssignedSector: EmployeeSector =
    memberAccount?.sector === 'private'
      ? 'private'
      : memberAccount?.sector === 'personal'
      ? 'personal'
      : 'government';
  const effectiveSector: EmployeeSector = isPayrollAdmin
    ? adminSectorWorkspaceView
    : userAssignedSector;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const resetLocalSessionState = useCallback(() => {
    lastHydratedSlicesRef.current = {
      months: '',
      expensesMap: '',
      budgets: '',
      wallet: '',
      events: '',
      history: '',
      savings: '',
      benefits: '',
    };
    const freshNow = new Date();
    const freshMonth = createDefaultMonthState(
      freshNow.getFullYear(),
      freshNow.getMonth() + 1,
      470,
      'job_order'
    );
    setMonthState(freshMonth);
    setExpenses([]);
    setGeneratedBudgets([]);
    setSavedMonths([]);
    setWalletTransactions([]);
    setImportantEvents([]);
    setHistory([]);
    setBenefitsConfig(DEFAULT_BENEFITS_CONFIG);
    setSavings({
      fullName: '',
      savingsTarget: 10000,
      accumulatedSavings: 2500,
      emergencyFund: 1500,
      monthlySavingsAllocation: 2000,
      monthlyEmergencyAllocation: 1000,
    });
    setPrivateMonthState(
      createDefaultPrivateMonthState(
        freshNow.getFullYear(),
        freshNow.getMonth() + 1,
        '',
        '',
        20000
      )
    );
    setPrivateHolidayEntries(
      buildDefaultPrivateHolidayEntries(
        freshNow.getFullYear(),
        freshNow.getMonth() + 1,
        [0, 6]
      )
    );
    setPrivateThirteenth(
      createDefaultThirteenthMonthRecord(freshNow.getFullYear(), 20000)
    );
    setPrivateBenefits(createDefaultPrivateBenefitsProfile());
    setPrivateExpenses([]);
    setPrivateGeneratedBudgets([]);
    setPrivateHistory([]);
    setPersonalTransactions([]);
    setPersonalBankAccounts([]);
  }, []);

  const refreshAdminDirectory = useCallback(async () => {
    if (!firebaseUser || !isPayrollAdmin) return;
    setMembersLoading(true);
    try {
      const [mList, iList] = await Promise.all([
        listAllMembers(),
        listAllMemberInvites(),
      ]);
      setMembersList(mList);
      setMemberInvites(iList);
    } catch (err) {
      console.error('Failed to load members directory:', err);
    } finally {
      setMembersLoading(false);
    }
  }, [firebaseUser, isPayrollAdmin]);

  const hydrateCloudWorkspace = useCallback(
    async (user: User, member: MemberAccount, showSuccessToast = false) => {
      if (!navigator.onLine || isHydratingRef.current) return;
      isHydratingRef.current = true;
      setCloudSyncing(true);
      try {
        setActiveStorageUser(user.uid);
        const currentKey = activeMonthKeyRef.current;
        const defaultSavings: UserSavingsProfile = {
          fullName: member.fullName || user.displayName || '',
          savingsTarget: 10000,
          accumulatedSavings: 2500,
          emergencyFund: 1500,
          monthlySavingsAllocation: 2000,
          monthlyEmergencyAllocation: 1000,
        };

        const profileResult = await ensureUserProfileDoc(
          user,
          member,
          loadLocalSavings() || defaultSavings,
          loadLocalBenefits() || DEFAULT_BENEFITS_CONFIG
        );

        const [
          cloudMonths,
          cloudExpensesMap,
          cloudBudgets,
          cloudWalletTxns,
          cloudEvents,
          cloudHistory,
        ] = await Promise.all([
          fetchAllCloudMonths(user.uid),
          fetchAllCloudExpensesByMonth(user.uid),
          fetchAllCloudGeneratedBudgets(user.uid),
          fetchAllCloudWalletTransactions(user.uid),
          fetchAllCloudImportantEvents(user.uid),
          fetchCloudHistory(user.uid),
        ]);

        const cloudIsEmpty =
          cloudMonths.length === 0 &&
          Object.keys(cloudExpensesMap).length === 0 &&
          cloudBudgets.length === 0 &&
          cloudWalletTxns.length === 0 &&
          cloudEvents.length === 0 &&
          cloudHistory.length === 0;

        if (cloudIsEmpty && isBootstrapAdminEmail(user.email)) {
          const legacy = readLegacyUnscopedLocalData();
          if (legacy.hasData) {
            const migratedSavings: UserSavingsProfile = legacy.savings
              ? {
                  ...legacy.savings,
                  fullName:
                    legacy.savings.fullName || member.fullName || '',
                }
              : profileResult.savings;
            const migratedBenefits =
              legacy.benefits || profileResult.benefitsConfig;

            await Promise.all([
              updateCloudSavingsAndBenefits(
                user.uid,
                migratedSavings,
                migratedBenefits,
                member.birthday
              ),
              ...legacy.months.map((m) => saveCloudMonth(user.uid, m)),
              ...Object.entries(legacy.expensesMap).map(([mKey, list]) =>
                syncMonthExpensesToCloud(user.uid, mKey, list)
              ),
              ...legacy.generatedBudgets.map((b) =>
                saveCloudGeneratedBudget(user.uid, b)
              ),
              ...legacy.walletTransactions.map((t) =>
                saveCloudWalletTransaction(user.uid, t)
              ),
              ...legacy.importantEvents.map((ev) =>
                saveCloudImportantEvent(user.uid, ev)
              ),
              ...legacy.history.map((h) =>
                saveCloudHistoryRecord(user.uid, h)
              ),
            ]);
            clearLegacyUnscopedLocalData();

            legacy.months.forEach((m) => saveLocalMonth(m));
            Object.entries(legacy.expensesMap).forEach(([mKey, list]) =>
              saveLocalMonthExpenses(mKey, list)
            );
            saveGeneratedBudgets(legacy.generatedBudgets);
            saveWalletTransactions(legacy.walletTransactions);
            saveImportantEvents(legacy.importantEvents);
            saveLocalHistory(legacy.history);
            saveLocalSavings(migratedSavings);
            saveLocalBenefits(migratedBenefits);

            const activeMigratedMonth =
              legacy.months.find((m) => m.monthKey === currentKey) ||
              legacy.months[0] ||
              createDefaultMonthState(
                Number(currentKey.split('-')[0]),
                Number(currentKey.split('-')[1]),
                470,
                'job_order'
              );
            const activeMigratedExpenses =
              legacy.expensesMap[activeMigratedMonth.monthKey] || [];

            lastMonthSyncHashRef.current = JSON.stringify(activeMigratedMonth);
            lastExpensesSyncHashRef.current = JSON.stringify(
              activeMigratedExpenses
            );
            lastProfileSyncHashRef.current = JSON.stringify({
              savings: migratedSavings,
              benefitsConfig: migratedBenefits,
            });
            lastHydratedSlicesRef.current = {
              months: JSON.stringify(legacy.months),
              expensesMap: JSON.stringify(legacy.expensesMap),
              budgets: JSON.stringify(legacy.generatedBudgets),
              wallet: JSON.stringify(legacy.walletTransactions),
              events: JSON.stringify(legacy.importantEvents),
              history: JSON.stringify(legacy.history),
              savings: JSON.stringify(migratedSavings),
              benefits: JSON.stringify(migratedBenefits),
            };

            setSavings(migratedSavings);
            setBenefitsConfig(migratedBenefits);
            setSavedMonths(legacy.months);
            setMonthState(activeMigratedMonth);
            setExpenses(activeMigratedExpenses);
            setGeneratedBudgets(legacy.generatedBudgets);
            setWalletTransactions(legacy.walletTransactions);
            setImportantEvents(legacy.importantEvents);
            setHistory(legacy.history);
            isCloudHydratedRef.current = true;
            setLastCloudSyncIso(new Date().toISOString());
            if (showSuccessToast) {
              showToast('Synced your local data to Cloud Database');
            }
            return;
          }
        }

        // Hydrate from Cloud truth only for slices that changed
        const prevSlices = lastHydratedSlicesRef.current;
        const monthsJson = JSON.stringify(cloudMonths);
        const expensesMapJson = JSON.stringify(cloudExpensesMap);
        const budgetsJson = JSON.stringify(cloudBudgets);
        const walletJson = JSON.stringify(cloudWalletTxns);
        const eventsJson = JSON.stringify(cloudEvents);
        const historyJson = JSON.stringify(cloudHistory);
        const savingsJson = JSON.stringify(profileResult.savings);
        const benefitsJson = JSON.stringify(profileResult.benefitsConfig);

        const firstHydration = !isCloudHydratedRef.current;

        if (firstHydration || savingsJson !== prevSlices.savings) {
          saveLocalSavings(profileResult.savings);
          setSavings(profileResult.savings);
        }
        if (firstHydration || benefitsJson !== prevSlices.benefits) {
          saveLocalBenefits(profileResult.benefitsConfig);
          setBenefitsConfig(profileResult.benefitsConfig);
        }
        if (firstHydration || monthsJson !== prevSlices.months) {
          cloudMonths.forEach((m) => saveLocalMonth(m));
          setSavedMonths(cloudMonths);
        }
        if (firstHydration || budgetsJson !== prevSlices.budgets) {
          saveGeneratedBudgets(cloudBudgets);
          setGeneratedBudgets(cloudBudgets);
        }
        if (firstHydration || walletJson !== prevSlices.wallet) {
          saveWalletTransactions(cloudWalletTxns);
          setWalletTransactions(cloudWalletTxns);
        }
        if (firstHydration || eventsJson !== prevSlices.events) {
          saveImportantEvents(cloudEvents);
          setImportantEvents(cloudEvents);
        }
        if (firstHydration || historyJson !== prevSlices.history) {
          saveLocalHistory(cloudHistory);
          setHistory(cloudHistory);
        }
        if (firstHydration || expensesMapJson !== prevSlices.expensesMap) {
          Object.entries(cloudExpensesMap).forEach(([mKey, list]) =>
            saveLocalMonthExpenses(mKey, list)
          );
        }

        const activeCloudMonth =
          cloudMonths.find((m) => m.monthKey === currentKey) ||
          loadLocalMonth(currentKey) ||
          createDefaultMonthState(
            Number(currentKey.split('-')[0]),
            Number(currentKey.split('-')[1]),
            cloudMonths[0]?.dailyRate ?? 470,
            cloudMonths[0]?.employmentType ?? 'job_order'
          );
        const activeCloudExpenses =
          cloudExpensesMap[activeCloudMonth.monthKey] || [];
        const activeCloudMonthJson = JSON.stringify(activeCloudMonth);
        const activeCloudExpensesJson = JSON.stringify(activeCloudExpenses);

        if (firstHydration || activeCloudMonthJson !== lastMonthSyncHashRef.current) {
          lastMonthSyncHashRef.current = activeCloudMonthJson;
          setMonthState(activeCloudMonth);
        }
        if (
          firstHydration ||
          activeCloudExpensesJson !== lastExpensesSyncHashRef.current
        ) {
          lastExpensesSyncHashRef.current = activeCloudExpensesJson;
          setExpenses(activeCloudExpenses);
        }

        lastProfileSyncHashRef.current = JSON.stringify({
          savings: profileResult.savings,
          benefitsConfig: profileResult.benefitsConfig,
        });
        lastHydratedSlicesRef.current = {
          months: monthsJson,
          expensesMap: expensesMapJson,
          budgets: budgetsJson,
          wallet: walletJson,
          events: eventsJson,
          history: historyJson,
          savings: savingsJson,
          benefits: benefitsJson,
        };

        // Hydrate Private Sector & System Config in parallel for Private users or Admins
        const isPrivOrAdmin =
          member.sector === 'private' ||
          member.role === 'admin' ||
          member.adminRole === 'system_admin' ||
          member.adminRole === 'payroll_admin' ||
          isBootstrapAdminEmail(user.email);

        try {
          const sysCfg = await fetchSystemPrivatePayrollConfig();
          saveLocalPrivateConfig(sysCfg);
          setSystemPrivateConfig(sysCfg);

          if (isPrivOrAdmin) {
            const pMonthKey = activePrivMonthKeyRef.current;
            const pYear = activePrivYearRef.current;
            const [
              pMonths,
              pHolidayLogs,
              pExpensesMap,
              p13th,
              pBenefits,
              pBudgets,
              pHistory,
            ] = await Promise.all([
              fetchAllCloudPrivateMonths(user.uid),
              fetchAllCloudPrivateHolidayLogs(user.uid),
              fetchAllCloudPrivateExpensesByMonth(user.uid),
              fetchCloudPrivateThirteenthMonth(user.uid, pYear),
              fetchCloudPrivateBenefits(user.uid),
              fetchAllCloudPrivateGeneratedBudgets(user.uid),
              fetchAllCloudPrivateHistory(user.uid),
            ]);

            pMonths.forEach((m) => saveLocalPrivateMonth(user.uid, m));
            Object.entries(pHolidayLogs).forEach(([k, entries]) =>
              saveLocalPrivateHolidayLog(user.uid, k, entries)
            );
            Object.entries(pExpensesMap).forEach(([k, list]) =>
              saveLocalPrivateExpenses(user.uid, k, list)
            );
            saveLocalPrivateBenefits(user.uid, pBenefits);
            saveLocalPrivateGeneratedBudgets(user.uid, pBudgets);
            saveLocalPrivateHistory(user.uid, pHistory);
            if (p13th) saveLocalPrivateThirteenth(user.uid, p13th);

            const [pY, pM] = pMonthKey.split('-').map(Number);
            const activePM =
              pMonths.find((m) => m.monthKey === pMonthKey) ||
              loadLocalPrivateMonth(user.uid, pMonthKey) ||
              createDefaultPrivateMonthState(
                pY || new Date().getFullYear(),
                pM || new Date().getMonth() + 1,
                member.fullName || user.displayName || '',
                sysCfg.defaultCompanyName,
                20000
              );
            const activeHol =
              pHolidayLogs[pMonthKey] ||
              loadLocalPrivateHolidayLog(user.uid, pMonthKey) ||
              buildDefaultPrivateHolidayEntries(
                activePM.year,
                activePM.month,
                activePM.restDaysOfWeek,
                sysCfg.customHolidayOverrides
              );
            const activePExp = pExpensesMap[pMonthKey] || [];
            const active13 =
              p13th ||
              loadLocalPrivateThirteenth(user.uid, pYear) ||
              createDefaultThirteenthMonthRecord(
                pYear,
                activePM.monthlyBasicSalary
              );

            lastPrivMonthSyncHashRef.current = JSON.stringify(activePM);
            lastPrivHolSyncHashRef.current = JSON.stringify(activeHol);
            lastPrivExpSyncHashRef.current = JSON.stringify(activePExp);
            lastPriv13thSyncHashRef.current = JSON.stringify(active13);
            lastPrivBenefitsSyncHashRef.current = JSON.stringify(pBenefits);

            setPrivateMonthState(activePM);
            setPrivateHolidayEntries(activeHol);
            setPrivateExpenses(activePExp);
            setPrivateThirteenth(active13);
            setPrivateBenefits(pBenefits);
            setPrivateGeneratedBudgets(pBudgets);
            setPrivateHistory(pHistory);
          }
        } catch (privErr) {
          console.error('Private workspace hydration note:', privErr);
        }

        // Hydrate Personal Money Manager (accessible to all approved users, strict owner-only)
        try {
          const [pTxns, pBanks] = await Promise.all([
            fetchAllCloudPersonalTransactions(user.uid),
            fetchAllCloudPersonalBankAccounts(user.uid),
          ]);
          saveLocalPersonalTransactions(user.uid, pTxns);
          saveLocalPersonalBankAccounts(user.uid, pBanks);
          setPersonalTransactions(pTxns);
          setPersonalBankAccounts(pBanks);
        } catch (personalErr) {
          console.error('Personal money hydration note:', personalErr);
        }

        isCloudHydratedRef.current = true;
        setLastCloudSyncIso(new Date().toISOString());

        if (showSuccessToast) {
          showToast('Cloud data synced across your devices');
        }
      } catch (err) {
        console.error('Cloud hydration error:', err);
      } finally {
        isHydratingRef.current = false;
        setCloudSyncing(false);
      }
    },
    []
  );

  // Firebase Auth state subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      isCloudHydratedRef.current = false;
      setAuthError(null);
      if (!user) {
        setFirebaseUser(null);
        setMemberAccount(null);
        setMembersList([]);
        setMemberInvites([]);
        setActiveStorageUser(null);
        resetLocalSessionState();
        setAuthReady(true);
        return;
      }

      setFirebaseUser(user);
      setActiveStorageUser(user.uid);
      setAuthLoading(true);
      try {
        let member = await fetchMemberAccount(user.uid);
        if (!member) {
          if (isBootstrapAdminEmail(user.email)) {
            member = await submitMemberRegistration(
              user,
              pendingDraftRef.current.fullName ||
                user.displayName ||
                'Mark Brian Angco',
              pendingDraftRef.current.birthday || '',
              pendingDraftRef.current.sector || 'government',
              pendingDraftRef.current.classification || 'Regular / Plantilla'
            );
          } else {
            const invite = await fetchMyInviteByEmail(user.email || '');
            if (
              invite?.status === 'approved' ||
              (pendingDraftRef.current.fullName.trim().length >= 2 &&
                pendingDraftRef.current.birthday)
            ) {
              member = await submitMemberRegistration(
                user,
                pendingDraftRef.current.fullName || invite?.fullName || '',
                pendingDraftRef.current.birthday || invite?.birthday || '',
                pendingDraftRef.current.sector || invite?.sector || 'private',
                pendingDraftRef.current.classification ||
                  invite?.classification ||
                  'Monthly Paid Employee'
              );
            }
          }
        }
        pendingDraftRef.current = {
          fullName: '',
          birthday: '',
          sector: 'private',
          classification: 'Monthly Paid Employee',
        };
        setMemberAccount(member);
        if (member?.status === 'approved' && member.accountActive !== false) {
          const activeKey = activeMonthKeyRef.current;
          const scopedSavedMonths = listAllLocalMonths();
          const scopedMonth = loadLocalMonth(activeKey);
          const scopedExpenses = loadLocalMonthExpenses(activeKey);
          const scopedSavings = loadLocalSavings();
          const scopedBenefits = loadLocalBenefits();
          const scopedBudgets = loadGeneratedBudgets();
          const scopedHistory = loadLocalHistory();
          const scopedEvents = loadImportantEvents();
          const scopedWallet = loadWalletTransactions();
          if (scopedMonth) setMonthState(scopedMonth);
          if (scopedExpenses) setExpenses(scopedExpenses);
          if (scopedSavings) setSavings(scopedSavings);
          if (scopedBenefits) setBenefitsConfig(scopedBenefits);
          if (scopedBudgets.length > 0) setGeneratedBudgets(scopedBudgets);
          if (scopedSavedMonths.length > 0) setSavedMonths(scopedSavedMonths);
          if (scopedHistory.length > 0) setHistory(scopedHistory);
          if (scopedEvents.length > 0) setImportantEvents(scopedEvents);
          if (scopedWallet.length > 0) setWalletTransactions(scopedWallet);

          // Local Private Sector hydration
          const pKey = activePrivMonthKeyRef.current;
          const pYr = activePrivYearRef.current;
          const lpm = loadLocalPrivateMonth(user.uid, pKey);
          const lph = loadLocalPrivateHolidayLog(user.uid, pKey);
          const lpe = loadLocalPrivateExpenses(user.uid, pKey);
          const lp13 = loadLocalPrivateThirteenth(user.uid, pYr);
          const lpb = loadLocalPrivateBenefits(user.uid);
          const lpBudgets = loadLocalPrivateGeneratedBudgets(user.uid);
          const lpHist = loadLocalPrivateHistory(user.uid);
          if (lpm) setPrivateMonthState(lpm);
          if (lph) setPrivateHolidayEntries(lph);
          if (lpe) setPrivateExpenses(lpe);
          if (lp13) setPrivateThirteenth(lp13);
          if (lpb) setPrivateBenefits(lpb);
          if (lpBudgets.length > 0) setPrivateGeneratedBudgets(lpBudgets);
          if (lpHist.length > 0) setPrivateHistory(lpHist);

          // Local Personal Money hydration (accessible regardless of sector)
          const lPersTxns = loadLocalPersonalTransactions(user.uid);
          const lPersBanks = loadLocalPersonalBankAccounts(user.uid);
          if (lPersTxns.length > 0) setPersonalTransactions(lPersTxns);
          if (lPersBanks.length > 0) setPersonalBankAccounts(lPersBanks);

          if (member.sector === 'private') {
            setAdminSectorWorkspaceView('private');
            setActiveTab('private_dashboard');
          } else if (member.sector === 'personal') {
            setAdminSectorWorkspaceView('personal');
            setActiveTab('personal_dashboard');
          } else {
            setAdminSectorWorkspaceView('government');
          }
        } else {
          resetLocalSessionState();
        }
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to load your member profile.'
        );
      } finally {
        setAuthLoading(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, [resetLocalSessionState]);

  // Real-time Member approval status listener while signed in
  useEffect(() => {
    if (!firebaseUser) return;
    const ref = doc(db, 'members', firebaseUser.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const nextSector: EmployeeSector =
          d.sector === 'private'
            ? 'private'
            : d.sector === 'personal'
            ? 'personal'
            : 'government';
        const nextRole: MemberRole = d.role === 'admin' ? 'admin' : 'member';
        const nextPermRole: UserPermissionRole =
          d.adminRole === 'system_admin' ||
          d.adminRole === 'payroll_admin' ||
          d.adminRole === 'government_employee' ||
          d.adminRole === 'private_employee' ||
          d.adminRole === 'personal_user'
            ? d.adminRole
            : nextRole === 'admin'
            ? 'system_admin'
            : nextSector === 'private'
            ? 'private_employee'
            : nextSector === 'personal'
            ? 'personal_user'
            : 'government_employee';
        const nextMember: MemberAccount = {
          uid: String(d.uid || firebaseUser.uid),
          email: String(d.email || firebaseUser.email || ''),
          fullName: String(d.fullName || ''),
          birthday: String(d.birthday || ''),
          role: nextRole,
          adminRole: nextPermRole,
          sector: nextSector,
          classification: String(d.classification || ''),
          accountActive:
            typeof d.accountActive === 'boolean' ? d.accountActive : true,
          status:
            d.status === 'approved' || d.status === 'rejected'
              ? d.status
              : 'pending',
          inviteId: String(d.inviteId || ''),
          requestedAt: String(d.requestedAt || ''),
          approvedBy: String(d.approvedBy || ''),
        };
        setMemberAccount((prev) => {
          if (
            prev?.status !== 'approved' &&
            nextMember.status === 'approved'
          ) {
            showToast('Admin approved your access! Loading workspace...');
          }
          return nextMember;
        });
      },
      (error) => {
        console.error('Member status listener error:', error);
      }
    );
    return unsub;
  }, [firebaseUser]);

  // Hydrate Cloud workspace when approved + refresh Admin directory
  useEffect(() => {
    if (
      !firebaseUser ||
      !memberAccount ||
      memberAccount.status !== 'approved' ||
      memberAccount.accountActive === false
    ) {
      return;
    }
    void hydrateCloudWorkspace(firebaseUser, memberAccount, false);
    if (
      memberAccount.role === 'admin' ||
      memberAccount.adminRole === 'system_admin' ||
      memberAccount.adminRole === 'payroll_admin' ||
      isBootstrapAdminEmail(firebaseUser.email)
    ) {
      void refreshAdminDirectory();
    }
  }, [
    firebaseUser,
    memberAccount?.uid,
    memberAccount?.status,
    memberAccount?.role,
    memberAccount?.adminRole,
    memberAccount?.accountActive,
    hydrateCloudWorkspace,
    refreshAdminDirectory,
  ]);

  // Auto-sync from Cloud when returning to tab (e.g., switching from phone to desktop)
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser || !memberAccount) return;
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      const nowMs = Date.now();
      if (nowMs - lastFocusSyncMsRef.current < 60000) return;
      lastFocusSyncMsRef.current = nowMs;
      void hydrateCloudWorkspace(firebaseUser, memberAccount, false);
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [isApprovedSession, firebaseUser, memberAccount, hydrateCloudWorkspace]);

  const handleGoogleSignIn = async (
    draftName: string,
    draftBirthday: string,
    draftSector: EmployeeSector,
    draftClassification: string
  ) => {
    setAuthError(null);
    setAuthLoading(true);
    pendingDraftRef.current = {
      fullName: draftName.trim(),
      birthday: draftBirthday,
      sector: draftSector,
      classification: draftClassification,
    };
    try {
      await signInWithGmail();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmitMemberDetails = async (
    fullName: string,
    birthday: string,
    sector: EmployeeSector,
    classification: string
  ) => {
    if (!firebaseUser) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const saved = await submitMemberRegistration(
        firebaseUser,
        fullName,
        birthday,
        sector,
        classification
      );
      setMemberAccount(saved);
      showToast(
        saved.status === 'approved'
          ? 'Profile verified & approved!'
          : 'Submitted to Admin for approval'
      );
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Failed to submit member details.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshMemberStatus = async () => {
    if (!firebaseUser) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const fresh = await fetchMemberAccount(firebaseUser.uid);
      setMemberAccount(fresh);
      if (fresh?.accountActive === false) {
        showToast('Account is deactivated by administrator');
      } else if (fresh?.status === 'approved') {
        showToast('Approved! Opening workspace...');
      } else {
        showToast('Still waiting for Admin approval');
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not refresh approval status.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    isCloudHydratedRef.current = false;
    setAdminSelectedMemberUid(null);
    await signOutAccount();
    setActiveTab('dashboard');
    showToast('Signed out');
  };

  useEffect(() => {
    const fallbackTab: TabKey =
      effectiveSector === 'private'
        ? 'private_dashboard'
        : effectiveSector === 'personal'
        ? 'personal_dashboard'
        : 'dashboard';
    if (!isAdminUser && activeTab === 'admin_expenses') {
      setActiveTab(fallbackTab);
    }
    if (!isPayrollAdmin && activeTab === 'admin_sectors') {
      setActiveTab(fallbackTab);
    }
  }, [isAdminUser, isPayrollAdmin, activeTab, effectiveSector]);

  // Keep payroll tabs restricted to user's assigned sector; Personal Money tabs are open to all approved users
  useEffect(() => {
    const govTabs: TabKey[] = [
      'dashboard',
      'calendar',
      'expenses',
      'savings',
      'wallet',
      'reports',
    ];
    const privTabs: TabKey[] = [
      'private_dashboard',
      'private_payroll',
      'private_holidays',
      'private_13th',
      'private_benefits',
      'private_budget',
      'private_wallet',
      'private_reports',
    ];
    if (effectiveSector === 'private' && govTabs.includes(activeTab)) {
      setActiveTab('private_dashboard');
    } else if (effectiveSector === 'government' && privTabs.includes(activeTab)) {
      setActiveTab('dashboard');
    } else if (
      effectiveSector === 'personal' &&
      (govTabs.includes(activeTab) || privTabs.includes(activeTab))
    ) {
      setActiveTab('personal_dashboard');
    }
  }, [effectiveSector, activeTab]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileMenuOpen]);

  // Auto-save current PayrollMonthState locally (offline-ready, isolated per approved UID)
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalMonth(monthState);
    setSavedMonths((prev) => {
      const idx = prev.findIndex((m) => m.monthKey === monthState.monthKey);
      if (idx === -1) {
        return [...prev, monthState].sort((a, b) =>
          a.monthKey.localeCompare(b.monthKey)
        );
      }
      if (prev[idx] === monthState) return prev;
      const next = [...prev];
      next[idx] = monthState;
      return next;
    });
    recordAutoSaveSnapshot(isOnline);
  }, [monthState, isOnline, firebaseUser, isApprovedSession]);

  // Auto-save SavingsProfile locally
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalSavings(savings);
    recordAutoSaveSnapshot(isOnline);
  }, [savings, isOnline, firebaseUser, isApprovedSession]);

  // Auto-save benefitsConfig locally
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalBenefits(benefitsConfig);
    recordAutoSaveSnapshot(isOnline);
  }, [benefitsConfig, isOnline, firebaseUser, isApprovedSession]);

  // Auto-save importantEvents locally
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveImportantEvents(importantEvents);
    recordAutoSaveSnapshot(isOnline);
  }, [importantEvents, isOnline, firebaseUser, isApprovedSession]);

  // Auto-save active month's expenses locally (isolated per monthKey)
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalMonthExpenses(monthState.monthKey, expenses);
    recordAutoSaveSnapshot(isOnline);
  }, [monthState.monthKey, expenses, isOnline, firebaseUser, isApprovedSession]);

  // Auto-save generated budgets table locally
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveGeneratedBudgets(generatedBudgets);
    recordAutoSaveSnapshot(isOnline);
  }, [generatedBudgets, isOnline, firebaseUser, isApprovedSession]);

  // Auto-save wallet transactions locally
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveWalletTransactions(walletTransactions);
    recordAutoSaveSnapshot(isOnline);
  }, [walletTransactions, isOnline, firebaseUser, isApprovedSession]);

  // Debounced Cloud sync for active PayrollMonthState
  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current
    ) {
      return;
    }
    const serialized = JSON.stringify(monthState);
    if (serialized === lastMonthSyncHashRef.current) return;
    const timer = window.setTimeout(() => {
      lastMonthSyncHashRef.current = serialized;
      void saveCloudMonth(firebaseUser.uid, monthState)
        .then(() => setLastCloudSyncIso(new Date().toISOString()))
        .catch((err) => console.error('Cloud month sync error:', err));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [monthState, isApprovedSession, firebaseUser, isOnline]);

  // Debounced Cloud sync for active month's Expenses
  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current
    ) {
      return;
    }
    const serialized = JSON.stringify(expenses);
    if (serialized === lastExpensesSyncHashRef.current) return;
    const timer = window.setTimeout(() => {
      lastExpensesSyncHashRef.current = serialized;
      void syncMonthExpensesToCloud(
        firebaseUser.uid,
        monthState.monthKey,
        expenses
      )
        .then(() => setLastCloudSyncIso(new Date().toISOString()))
        .catch((err) => console.error('Cloud expenses sync error:', err));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [
    expenses,
    monthState.monthKey,
    isApprovedSession,
    firebaseUser,
    isOnline,
  ]);

  // Debounced Cloud sync for SavingsProfile + GlobalBenefitsConfig
  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current
    ) {
      return;
    }
    const serialized = JSON.stringify({ savings, benefitsConfig });
    if (serialized === lastProfileSyncHashRef.current) return;
    const timer = window.setTimeout(() => {
      lastProfileSyncHashRef.current = serialized;
      void updateCloudSavingsAndBenefits(
        firebaseUser.uid,
        savings,
        benefitsConfig,
        memberAccount?.birthday || ''
      )
        .then(() => setLastCloudSyncIso(new Date().toISOString()))
        .catch((err) => console.error('Cloud profile sync error:', err));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [
    savings,
    benefitsConfig,
    memberAccount?.birthday,
    isApprovedSession,
    firebaseUser,
    isOnline,
  ]);

  // Automatically flush & sync to Cloud when internet returns after offline edits
  useEffect(() => {
    if (!isOnline || !isApprovedSession || !firebaseUser) return;
    const meta = readSyncMeta();
    if (meta.pendingOfflineSync) {
      saveLocalMonth(monthState);
      saveLocalSavings(savings);
      saveLocalBenefits(benefitsConfig);
      saveImportantEvents(importantEvents);
      saveLocalMonthExpenses(monthState.monthKey, expenses);
      saveGeneratedBudgets(generatedBudgets);
      saveLocalHistory(history);
      saveWalletTransactions(walletTransactions);
      recordAutoSaveSnapshot(true);

      void Promise.all([
        saveCloudMonth(firebaseUser.uid, monthState),
        syncMonthExpensesToCloud(
          firebaseUser.uid,
          monthState.monthKey,
          expenses
        ),
        updateCloudSavingsAndBenefits(
          firebaseUser.uid,
          savings,
          benefitsConfig,
          memberAccount?.birthday || ''
        ),
        ...generatedBudgets.map((b) =>
          saveCloudGeneratedBudget(firebaseUser.uid, b)
        ),
        ...walletTransactions.map((t) =>
          saveCloudWalletTransaction(firebaseUser.uid, t)
        ),
        ...importantEvents.map((ev) =>
          saveCloudImportantEvent(firebaseUser.uid, ev)
        ),
        ...history.map((h) => saveCloudHistoryRecord(firebaseUser.uid, h)),
      ])
        .then(() => {
          setLastCloudSyncIso(new Date().toISOString());
          showToast('Internet connected — offline changes synced to Cloud');
        })
        .catch((err) => console.error('Offline cloud flush error:', err));
    }
  }, [isOnline, isApprovedSession, firebaseUser]);

  // --- Private Sector Local & Cloud Sync Effects ---
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalPrivateMonth(firebaseUser.uid, privateMonthState);
  }, [privateMonthState, isApprovedSession, firebaseUser]);

  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalPrivateHolidayLog(
      firebaseUser.uid,
      privateMonthState.monthKey,
      privateHolidayEntries
    );
  }, [
    privateHolidayEntries,
    privateMonthState.monthKey,
    isApprovedSession,
    firebaseUser,
  ]);

  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalPrivateExpenses(
      firebaseUser.uid,
      privateMonthState.monthKey,
      privateExpenses
    );
  }, [
    privateExpenses,
    privateMonthState.monthKey,
    isApprovedSession,
    firebaseUser,
  ]);

  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalPrivateThirteenth(firebaseUser.uid, privateThirteenth);
  }, [privateThirteenth, isApprovedSession, firebaseUser]);

  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalPrivateBenefits(firebaseUser.uid, privateBenefits);
  }, [privateBenefits, isApprovedSession, firebaseUser]);

  // --- Personal Money Manager Local Persistence ---
  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalPersonalTransactions(firebaseUser.uid, personalTransactions);
  }, [personalTransactions, isApprovedSession, firebaseUser]);

  useEffect(() => {
    if (!isApprovedSession || !firebaseUser) return;
    saveLocalPersonalBankAccounts(firebaseUser.uid, personalBankAccounts);
  }, [personalBankAccounts, isApprovedSession, firebaseUser]);

  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current ||
      (userAssignedSector !== 'private' && !isPayrollAdmin)
    ) {
      return;
    }
    const s = JSON.stringify(privateMonthState);
    if (s === lastPrivMonthSyncHashRef.current) return;
    const t = window.setTimeout(() => {
      lastPrivMonthSyncHashRef.current = s;
      void saveCloudPrivateMonth(firebaseUser.uid, privateMonthState).catch(
        (err) => console.error('Cloud private month sync error:', err)
      );
    }, 1100);
    return () => window.clearTimeout(t);
  }, [
    privateMonthState,
    isApprovedSession,
    firebaseUser,
    isOnline,
    userAssignedSector,
    isPayrollAdmin,
  ]);

  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current ||
      (userAssignedSector !== 'private' && !isPayrollAdmin)
    ) {
      return;
    }
    const s = JSON.stringify(privateHolidayEntries);
    if (s === lastPrivHolSyncHashRef.current) return;
    const t = window.setTimeout(() => {
      lastPrivHolSyncHashRef.current = s;
      void saveCloudPrivateHolidayLog(
        firebaseUser.uid,
        privateMonthState.monthKey,
        privateHolidayEntries
      ).catch((err) => console.error('Cloud private holiday sync error:', err));
    }, 1100);
    return () => window.clearTimeout(t);
  }, [
    privateHolidayEntries,
    privateMonthState.monthKey,
    isApprovedSession,
    firebaseUser,
    isOnline,
    userAssignedSector,
    isPayrollAdmin,
  ]);

  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current ||
      (userAssignedSector !== 'private' && !isPayrollAdmin)
    ) {
      return;
    }
    const s = JSON.stringify(privateExpenses);
    if (s === lastPrivExpSyncHashRef.current) return;
    const t = window.setTimeout(() => {
      lastPrivExpSyncHashRef.current = s;
      void syncPrivateMonthExpensesToCloud(
        firebaseUser.uid,
        privateMonthState.monthKey,
        privateExpenses
      ).catch((err) => console.error('Cloud private expenses sync error:', err));
    }, 1100);
    return () => window.clearTimeout(t);
  }, [
    privateExpenses,
    privateMonthState.monthKey,
    isApprovedSession,
    firebaseUser,
    isOnline,
    userAssignedSector,
    isPayrollAdmin,
  ]);

  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current ||
      (userAssignedSector !== 'private' && !isPayrollAdmin)
    ) {
      return;
    }
    const s = JSON.stringify(privateThirteenth);
    if (s === lastPriv13thSyncHashRef.current) return;
    const t = window.setTimeout(() => {
      lastPriv13thSyncHashRef.current = s;
      void saveCloudPrivateThirteenthMonth(
        firebaseUser.uid,
        privateThirteenth
      ).catch((err) => console.error('Cloud 13th month sync error:', err));
    }, 1100);
    return () => window.clearTimeout(t);
  }, [
    privateThirteenth,
    isApprovedSession,
    firebaseUser,
    isOnline,
    userAssignedSector,
    isPayrollAdmin,
  ]);

  useEffect(() => {
    if (
      !isApprovedSession ||
      !firebaseUser ||
      !isOnline ||
      !isCloudHydratedRef.current ||
      (userAssignedSector !== 'private' && !isPayrollAdmin)
    ) {
      return;
    }
    const s = JSON.stringify(privateBenefits);
    if (s === lastPrivBenefitsSyncHashRef.current) return;
    const t = window.setTimeout(() => {
      lastPrivBenefitsSyncHashRef.current = s;
      void saveCloudPrivateBenefits(firebaseUser.uid, privateBenefits).catch(
        (err) => console.error('Cloud private benefits sync error:', err)
      );
    }, 1100);
    return () => window.clearTimeout(t);
  }, [
    privateBenefits,
    isApprovedSession,
    firebaseUser,
    isOnline,
    userAssignedSector,
    isPayrollAdmin,
  ]);

  const privateCalc = useMemo(
    () =>
      calculatePrivateSalary(
        privateMonthState,
        privateHolidayEntries,
        systemPrivateConfig
      ),
    [privateMonthState, privateHolidayEntries, systemPrivateConfig]
  );

  const privateThirteenthSummary = useMemo(
    () => calculateThirteenthMonthSummary(privateThirteenth),
    [privateThirteenth]
  );

  const calc = useMemo(
    () =>
      calculateMonthlyBudget(
        monthState,
        expenses,
        savings,
        benefitsConfig,
        importantEvents
      ),
    [monthState, expenses, savings, benefitsConfig, importantEvents]
  );

  const handleChangePrivateMonthYear = (year: number, month: number) => {
    const uid = firebaseUser?.uid || 'anon';
    const nextKey = getMonthKey(year, month);
    const localM = loadLocalPrivateMonth(uid, nextKey);
    const nextM =
      localM ||
      createDefaultPrivateMonthState(
        year,
        month,
        privateMonthState.employeeName || memberAccount?.fullName || '',
        privateMonthState.companyName || systemPrivateConfig.defaultCompanyName,
        privateMonthState.monthlyBasicSalary || 20000
      );
    const localHol =
      loadLocalPrivateHolidayLog(uid, nextKey) ||
      buildDefaultPrivateHolidayEntries(
        year,
        month,
        nextM.restDaysOfWeek,
        systemPrivateConfig.customHolidayOverrides
      );
    const localExp = loadLocalPrivateExpenses(uid, nextKey) || [];
    setPrivateMonthState(nextM);
    setPrivateHolidayEntries(localHol);
    setPrivateExpenses(localExp);
  };

  const handleChangeThirteenthYear = async (year: number) => {
    const uid = firebaseUser?.uid;
    let nextRec = uid ? loadLocalPrivateThirteenth(uid, year) : null;
    if (!nextRec && uid && isOnline) {
      nextRec = await fetchCloudPrivateThirteenthMonth(uid, year);
    }
    setPrivateThirteenth(
      nextRec ||
        createDefaultThirteenthMonthRecord(
          year,
          privateMonthState.monthlyBasicSalary || 20000
        )
    );
  };

  const handleSavePrivateSnapshot = () => {
    const uid = firebaseUser?.uid || 'anon';
    const label = `${MONTH_NAMES[privateMonthState.month - 1]} ${privateMonthState.year}`;
    const budgetSummary = calculatePrivateBudgetByScope(
      'monthly_budget',
      privateCalc,
      privateMonthState,
      privateExpenses,
      privateThirteenthSummary.estimatedThirteenthMonthPay,
      savings.monthlySavingsAllocation,
      savings.monthlyEmergencyAllocation
    );
    const rec: PrivatePayrollHistoryRecord = {
      id: `phist-${privateMonthState.monthKey}`,
      monthKey: privateMonthState.monthKey,
      label,
      employmentType: privateMonthState.employmentType,
      monthlyBasicSalary: privateMonthState.monthlyBasicSalary,
      grossSalary: privateCalc.grossSalary,
      overtimeEarnings: privateCalc.overtimePay,
      holidayPay: privateCalc.holidaySummary.totalHolidayPay,
      totalEmployeeDeductions: privateCalc.totalEmployeeDeductions,
      estimatedNetSalary: privateCalc.estimatedNetSalary,
      actualTakeHomePay: privateCalc.actualTakeHomePay,
      totalExpenses: budgetSummary.totalExpenses,
      savingsAllocated: budgetSummary.reservedSavings,
      savedAtIso: new Date().toISOString(),
    };
    setPrivateHistory((prev) => {
      const next = [rec, ...prev.filter((r) => r.id !== rec.id)];
      saveLocalPrivateHistory(uid, next);
      return next;
    });
    if (isApprovedSession && firebaseUser && isOnline) {
      void saveCloudPrivateHistory(firebaseUser.uid, rec).catch((err) =>
        console.error('Private snapshot sync error:', err)
      );
    }
    showToast(`Saved ${label} private payroll snapshot`);
  };

  const handleGeneratePrivateBudgetReport = (
    scope: PrivatePaydayScope,
    scopeLabel: string
  ) => {
    const uid = firebaseUser?.uid || 'anon';
    const monthLabelText = `${MONTH_NAMES[privateMonthState.month - 1]} ${privateMonthState.year}`;
    const summary = calculatePrivateBudgetByScope(
      scope,
      privateCalc,
      privateMonthState,
      privateExpenses,
      privateThirteenthSummary.estimatedThirteenthMonthPay,
      savings.monthlySavingsAllocation,
      savings.monthlyEmergencyAllocation
    );
    const rec: PrivateGeneratedBudgetRecord = {
      id: `pbud-${privateMonthState.monthKey}__${scope}`,
      monthKey: privateMonthState.monthKey,
      monthLabel: monthLabelText,
      scope,
      scopeLabel,
      grossSalary: summary.grossPay,
      estimatedNetSalary: summary.estimatedNetPay,
      actualTakeHomePay: summary.actualTakeHomePay,
      totalDeductions: summary.totalDeductions,
      totalExpenses: summary.totalExpenses,
      reservedSavings: summary.reservedSavings,
      reservedEmergency: summary.reservedEmergency,
      remainingBalance: summary.remainingBalance,
      expenseItems: summary.scopedExpenses,
      generatedAtIso: new Date().toISOString(),
    };
    setPrivateGeneratedBudgets((prev) => {
      const next = [rec, ...prev.filter((r) => r.id !== rec.id)];
      saveLocalPrivateGeneratedBudgets(uid, next);
      return next;
    });
    if (isApprovedSession && firebaseUser && isOnline) {
      void saveCloudPrivateGeneratedBudget(firebaseUser.uid, rec).catch((err) =>
        console.error('Private generated budget sync error:', err)
      );
    }
    showToast(`Generated ${monthLabelText} · ${scopeLabel} report`);
  };

  const handleChangeMonthYear = (year: number, month: number) => {
    if (isApprovedSession && firebaseUser && isOnline && isCloudHydratedRef.current) {
      const prevMonthJson = JSON.stringify(monthState);
      if (prevMonthJson !== lastMonthSyncHashRef.current) {
        lastMonthSyncHashRef.current = prevMonthJson;
        void saveCloudMonth(firebaseUser.uid, monthState).catch((err) =>
          console.error('Cloud month switch sync error:', err)
        );
      }
      const prevExpJson = JSON.stringify(expenses);
      if (prevExpJson !== lastExpensesSyncHashRef.current) {
        lastExpensesSyncHashRef.current = prevExpJson;
        void syncMonthExpensesToCloud(
          firebaseUser.uid,
          monthState.monthKey,
          expenses
        ).catch((err) =>
          console.error('Cloud expenses switch sync error:', err)
        );
      }
    }

    const nextKey = getMonthKey(year, month);
    const local = loadLocalMonth(nextKey);
    const nextState =
      local ||
      createDefaultMonthState(
        year,
        month,
        monthState.dailyRate,
        monthState.employmentType
      );
    const nextExpenses = loadLocalMonthExpenses(nextKey) ?? [];
    if (local) {
      lastMonthSyncHashRef.current = JSON.stringify(nextState);
    }
    lastExpensesSyncHashRef.current = JSON.stringify(nextExpenses);
    setMonthState(nextState);
    setExpenses(nextExpenses);
  };

  const handleSaveAndGenerateMonth = (
    targetYear: number,
    targetMonth: number,
    targetScope: PayrollScope,
    monthExpenses: ExpenseItem[]
  ) => {
    const targetKey = getMonthKey(targetYear, targetMonth);
    const baseState =
      targetKey === monthState.monthKey
        ? monthState
        : loadLocalMonth(targetKey) ||
          createDefaultMonthState(
            targetYear,
            targetMonth,
            monthState.dailyRate,
            monthState.employmentType
          );

    const nextTargetState: PayrollMonthState = {
      ...baseState,
      budgetGenerated: true,
    };

    const cleanExpenses = monthExpenses.map((e) => ({ ...e }));
    const existingMonthItems =
      loadLocalMonthExpenses(targetKey) ??
      (targetKey === monthState.monthKey ? expenses : []);
    const qSaved = generatedBudgets.find(
      (r) => r.monthKey === targetKey && r.scope === 'quincenas'
    )?.expenseItems;
    const kSaved = generatedBudgets.find(
      (r) => r.monthKey === targetKey && r.scope === 'katapusan'
    )?.expenseItems;

    let mergedMonthExpenses: ExpenseItem[];
    let scopedRecordExpenses: ExpenseItem[];

    if (targetScope === 'quincenas') {
      const preservedKatapusan = (
        kSaved ?? existingMonthItems.filter((e) => e.assignedPayday === 'katapusan')
      ).filter((e) => e.assignedPayday === 'katapusan');
      const onlyQuincenasOrSplit = cleanExpenses.filter(
        (e) => e.assignedPayday !== 'katapusan'
      );
      scopedRecordExpenses =
        onlyQuincenasOrSplit.length > 0 ? onlyQuincenasOrSplit : cleanExpenses;
      mergedMonthExpenses = dedupeExpenseItems([
        ...cleanExpenses,
        ...preservedKatapusan,
      ]);
    } else if (targetScope === 'katapusan') {
      const preservedQuincenas = (
        qSaved ?? existingMonthItems.filter((e) => e.assignedPayday === 'quincenas')
      ).filter((e) => e.assignedPayday === 'quincenas');
      const onlyKatapusanOrSplit = cleanExpenses.filter(
        (e) => e.assignedPayday !== 'quincenas'
      );
      scopedRecordExpenses =
        onlyKatapusanOrSplit.length > 0 ? onlyKatapusanOrSplit : cleanExpenses;
      mergedMonthExpenses = dedupeExpenseItems([
        ...preservedQuincenas,
        ...cleanExpenses,
      ]);
    } else {
      scopedRecordExpenses = dedupeExpenseItems(cleanExpenses);
      mergedMonthExpenses = scopedRecordExpenses;
    }

    saveLocalMonthExpenses(targetKey, mergedMonthExpenses);
    saveLocalMonth(nextTargetState);

    setMonthState(nextTargetState);
    setExpenses(mergedMonthExpenses);
    setPayrollScope(targetScope);

    const targetCalc = calculateMonthlyBudget(
      nextTargetState,
      mergedMonthExpenses,
      savings,
      benefitsConfig,
      importantEvents
    );

    const daysCount = getDaysInMonth(targetYear, targetMonth);
    const mLabel = `${MONTH_NAMES[targetMonth - 1]} ${targetYear}`;
    const sLabel =
      targetScope === 'quincenas'
        ? 'Quincenas (1–15)'
        : targetScope === 'katapusan'
        ? `Katapusan (16–${daysCount})`
        : `Whole Date (1–${daysCount})`;

    const recordId = `${targetKey}__${targetScope}`;
    const scopedGross =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.grossSalary
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.grossSalary
        : targetCalc.totalGrossSalary;
    const scopedDed =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.deductionsShare
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.deductionsShare
        : targetCalc.totalDeductions;
    const scopedNet =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.expectedNetSalary
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.expectedNetSalary
        : targetCalc.totalExpectedTakeHome;
    const scopedExp =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.totalExpenses
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.totalExpenses
        : targetCalc.totalMonthlyExpenses;
    const scopedSavFund =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.suggestedSavings
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.suggestedSavings
        : targetCalc.totalSuggestedSavings;
    const scopedEmgFund =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.suggestedEmergencyFund
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.suggestedEmergencyFund
        : targetCalc.totalSuggestedEmergency;
    const finalRemaining = scopedNet - scopedExp - scopedSavFund - scopedEmgFund;

    const scopedOtPay =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.otSalary
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.otSalary
        : targetCalc.totalOtEarnings;
    const scopedObPay =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.obSalary
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.obSalary
        : targetCalc.totalObEarnings;
    const scopedGratuityPay =
      targetScope === 'quincenas'
        ? targetCalc.quincenas.gratuityPay
        : targetScope === 'katapusan'
        ? targetCalc.katapusan.gratuityPay
        : targetCalc.totalGratuityPay;

    const existingRecord = generatedBudgets.find((r) => r.id === recordId);
    const prevSav =
      existingRecord?.savingsFund ?? existingRecord?.suggestedSavings ?? 0;
    const prevEmg = existingRecord?.emergencyFund ?? 0;
    const deltaSav = scopedSavFund - prevSav;
    const deltaEmg = scopedEmgFund - prevEmg;

    const record: GeneratedBudgetRecord = {
      id: recordId,
      monthKey: targetKey,
      monthLabel: mLabel,
      scope: targetScope,
      scopeLabel: sLabel,
      employmentType: targetCalc.employmentType,
      dailyRate: nextTargetState.dailyRate,
      quincenasDays: targetCalc.quincenas.workingDays,
      quincenasNet: targetCalc.quincenas.expectedNetSalary,
      quincenasExpenses: targetCalc.quincenas.totalExpenses,
      katapusanDays: targetCalc.katapusan.workingDays,
      katapusanNet: targetCalc.katapusan.expectedNetSalary,
      katapusanExpenses: targetCalc.katapusan.totalExpenses,
      wholeDays: targetCalc.totalWorkingDays,
      wholeNet: targetCalc.totalExpectedTakeHome,
      wholeExpenses: targetCalc.totalMonthlyExpenses,
      grossPay: scopedGross,
      deductions: scopedDed,
      otPay: scopedOtPay,
      obPay: scopedObPay,
      gratuityPay: scopedGratuityPay,
      savingsFund: scopedSavFund,
      emergencyFund: scopedEmgFund,
      finalRemainingBalance: finalRemaining,
      expenseCount: scopedRecordExpenses.length,
      expenseItems: scopedRecordExpenses,
      suggestedSavings: scopedSavFund,
      generatedAtIso: new Date().toISOString(),
    };

    setGeneratedBudgets((prev) => [
      record,
      ...prev.filter((r) => r.id !== record.id),
    ]);
    let nextSavingsAfterGenerate = savings;
    if (deltaSav !== 0 || deltaEmg !== 0) {
      nextSavingsAfterGenerate = {
        ...savings,
        accumulatedSavings: Math.max(0, savings.accumulatedSavings + deltaSav),
        emergencyFund: Math.max(0, savings.emergencyFund + deltaEmg),
      };
      setSavings(nextSavingsAfterGenerate);
    }

    if (isApprovedSession && firebaseUser && isOnline) {
      lastMonthSyncHashRef.current = JSON.stringify(nextTargetState);
      if (targetKey === monthState.monthKey) {
        lastExpensesSyncHashRef.current = JSON.stringify(mergedMonthExpenses);
      }
      lastProfileSyncHashRef.current = JSON.stringify({
        savings: nextSavingsAfterGenerate,
        benefitsConfig,
      });
      void Promise.all([
        saveCloudMonth(firebaseUser.uid, nextTargetState),
        syncMonthExpensesToCloud(
          firebaseUser.uid,
          targetKey,
          mergedMonthExpenses
        ),
        saveCloudGeneratedBudget(firebaseUser.uid, record),
        updateCloudSavingsAndBenefits(
          firebaseUser.uid,
          nextSavingsAfterGenerate,
          benefitsConfig,
          memberAccount?.birthday || ''
        ),
      ])
        .then(() => setLastCloudSyncIso(new Date().toISOString()))
        .catch((err) => console.error('Cloud generate sync error:', err));
    }

    showToast(`Saved ${mLabel} (${sLabel}) to Expenses & Savings Table`);
  };

  const handleGenerateBudget = () => {
    handleSaveAndGenerateMonth(
      monthState.year,
      monthState.month,
      payrollScope,
      expenses
    );
    setActiveTab('expenses');
  };

  const handleSaveSnapshot = () => {
    const label = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
    const qSave =
      monthState.actualQuincenasSavings > 0
        ? monthState.actualQuincenasSavings
        : calc.quincenas.suggestedSavings;
    const kSave =
      monthState.actualKatapusanSavings > 0
        ? monthState.actualKatapusanSavings
        : calc.katapusan.suggestedSavings;

    const record: PayrollHistoryRecord = {
      id: `hist-${monthState.monthKey}`,
      monthKey: monthState.monthKey,
      label,
      dailyRate: monthState.dailyRate,
      quincenasDays: calc.quincenas.workingDays,
      katapusanDays: calc.katapusan.workingDays,
      quincenasExpected: calc.quincenas.expectedNetSalary,
      katapusanExpected: calc.katapusan.expectedNetSalary,
      quincenasActual: monthState.actualQuincenasSalary,
      katapusanActual: monthState.actualKatapusanSalary,
      otHours: calc.totalOtHours,
      otEarnings: calc.totalOtEarnings,
      totalDeductions: calc.totalDeductions,
      totalExpenses: calc.totalMonthlyExpenses,
      actualSavings: qSave + kSave,
      emergencyContribution:
        monthState.emergencyContribution || calc.totalSuggestedEmergency,
      savedAtIso: new Date().toISOString(),
    };

    setHistory((prev) => {
      const next = [record, ...prev.filter((r) => r.id !== record.id)];
      saveLocalHistory(next);
      return next;
    });

    if (isApprovedSession && firebaseUser && isOnline) {
      void saveCloudHistoryRecord(firebaseUser.uid, record)
        .then(() => setLastCloudSyncIso(new Date().toISOString()))
        .catch((err) => console.error('Cloud snapshot sync error:', err));
    }

    showToast(`Saved ${label} payroll snapshot`);
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveLocalHistory(next);
      return next;
    });
    if (isApprovedSession && firebaseUser && isOnline) {
      void deleteCloudHistoryRecord(firebaseUser.uid, id).catch((err) =>
        console.error('Cloud history delete error:', err)
      );
    }
  };

  const handleDeleteGeneratedBudget = (id: string) => {
    const target = generatedBudgets.find((r) => r.id === id);
    setGeneratedBudgets((prev) => prev.filter((r) => r.id !== id));
    if (target) {
      const remSav = target.savingsFund ?? target.suggestedSavings ?? 0;
      const remEmg = target.emergencyFund ?? 0;
      if (remSav > 0 || remEmg > 0) {
        setSavings((prev) => ({
          ...prev,
          accumulatedSavings: Math.max(0, prev.accumulatedSavings - remSav),
          emergencyFund: Math.max(0, prev.emergencyFund - remEmg),
        }));
      }
    }
    if (isApprovedSession && firebaseUser && isOnline) {
      void deleteCloudGeneratedBudget(firebaseUser.uid, id).catch((err) =>
        console.error('Cloud budget delete error:', err)
      );
    }
    showToast('Deleted generated budget entry');
  };

  const handleDeleteSavedMonth = (mKey: string) => {
    deleteLocalMonth(mKey);
    if (mKey === monthState.monthKey) {
      const [yStr, mStr] = mKey.split('-');
      const resetMonth = createDefaultMonthState(
        Number(yStr),
        Number(mStr),
        470,
        'job_order'
      );
      lastMonthSyncHashRef.current = JSON.stringify(resetMonth);
      lastExpensesSyncHashRef.current = '[]';
      setExpenses([]);
      setMonthState(resetMonth);
    } else {
      setSavedMonths(listAllLocalMonths());
    }
    if (isApprovedSession && firebaseUser && isOnline) {
      void Promise.all([
        deleteCloudMonth(firebaseUser.uid, mKey),
        syncMonthExpensesToCloud(firebaseUser.uid, mKey, []),
      ]).catch((err) => console.error('Cloud month delete error:', err));
    }
    showToast(`Deleted saved data for ${mKey}`);
  };

  const handleDeleteAllData = () => {
    clearAllLocalData();
    if (firebaseUser) {
      clearLocalPersonalMoneyData(firebaseUser.uid);
    }
    const freshNow = new Date();
    const freshMonth = createDefaultMonthState(
      freshNow.getFullYear(),
      freshNow.getMonth() + 1,
      470,
      'job_order'
    );
    const resetSavings: UserSavingsProfile = {
      fullName: memberAccount?.fullName || '',
      savingsTarget: 10000,
      accumulatedSavings: 0,
      emergencyFund: 0,
      monthlySavingsAllocation: 2000,
      monthlyEmergencyAllocation: 1000,
    };
    lastMonthSyncHashRef.current = JSON.stringify(freshMonth);
    lastExpensesSyncHashRef.current = '[]';
    lastProfileSyncHashRef.current = JSON.stringify({
      savings: resetSavings,
      benefitsConfig: DEFAULT_BENEFITS_CONFIG,
    });
    setPayrollScope('whole_month');
    setGeneratedBudgets([]);
    setHistory([]);
    setExpenses([]);
    setBenefitsConfig(DEFAULT_BENEFITS_CONFIG);
    setImportantEvents([]);
    setWalletTransactions([]);
    setPersonalTransactions([]);
    setPersonalBankAccounts([]);
    setSavings(resetSavings);
    setMonthState(freshMonth);

    if (isApprovedSession && firebaseUser && isOnline) {
      void Promise.all([
        deleteAllUserCloudData(firebaseUser.uid),
        deleteAllCloudPersonalMoneyData(firebaseUser.uid),
        updateCloudSavingsAndBenefits(
          firebaseUser.uid,
          resetSavings,
          DEFAULT_BENEFITS_CONFIG,
          memberAccount?.birthday || ''
        ),
      ]).catch((err) => console.error('Cloud wipe error:', err));
    }
    showToast('All saved payroll, budget, wallet, and personal data deleted');
  };

  const handleAddWalletTransaction = (tx: WalletTransaction) => {
    setWalletTransactions((prev) => [tx, ...prev]);
    if (tx.card === 'bpi_savings' || tx.card === 'private_savings') {
      const delta = tx.action === 'deposit' ? tx.amount : -tx.amount;
      setSavings((prev) => ({
        ...prev,
        accumulatedSavings: Math.max(0, prev.accumulatedSavings + delta),
      }));
    } else if (tx.card === 'bpi_emergency' || tx.card === 'private_emergency') {
      const delta = tx.action === 'deposit' ? tx.amount : -tx.amount;
      setSavings((prev) => ({
        ...prev,
        emergencyFund: Math.max(0, prev.emergencyFund + delta),
      }));
    }
    if (isApprovedSession && firebaseUser && isOnline) {
      void saveCloudWalletTransaction(firebaseUser.uid, tx).catch((err) =>
        console.error('Cloud wallet tx save error:', err)
      );
    }
    showToast(
      `${tx.action === 'withdraw' ? 'Deducted' : 'Added'} ${formatPeso(
        tx.amount
      )} (${tx.reason})`
    );
  };

  const handleDeleteWalletTransaction = (id: string) => {
    const target = walletTransactions.find((t) => t.id === id);
    if (!target) return;
    setWalletTransactions((prev) => prev.filter((t) => t.id !== id));
    if (target.card === 'bpi_savings' || target.card === 'private_savings') {
      const reverseDelta =
        target.action === 'deposit' ? -target.amount : target.amount;
      setSavings((prev) => ({
        ...prev,
        accumulatedSavings: Math.max(0, prev.accumulatedSavings + reverseDelta),
      }));
    } else if (
      target.card === 'bpi_emergency' ||
      target.card === 'private_emergency'
    ) {
      const reverseDelta =
        target.action === 'deposit' ? -target.amount : target.amount;
      setSavings((prev) => ({
        ...prev,
        emergencyFund: Math.max(0, prev.emergencyFund + reverseDelta),
      }));
    }
    if (isApprovedSession && firebaseUser && isOnline) {
      void deleteCloudWalletTransaction(firebaseUser.uid, id).catch((err) =>
        console.error('Cloud wallet tx delete error:', err)
      );
    }
    showToast(`Reverted wallet entry "${target.reason}"`);
  };

  // --- Personal Money Manager CRUD & Transfer Handlers ---
  const handleSavePersonalTransaction = (tx: PersonalMoneyTransaction) => {
    setPersonalTransactions((prev) => {
      const exists = prev.some((t) => t.id === tx.id);
      return exists ? prev.map((t) => (t.id === tx.id ? tx : t)) : [tx, ...prev];
    });
    if (isApprovedSession && firebaseUser && isOnline) {
      void saveCloudPersonalTransaction(firebaseUser.uid, tx).catch((err) =>
        console.error('Cloud personal tx save error:', err)
      );
    }
    showToast(`Saved ${tx.category} (${formatPeso(tx.amount)})`);
  };

  const handleDeletePersonalTransaction = (txId: string) => {
    const target = personalTransactions.find((t) => t.id === txId);
    if (!target) return;

    if (target.kind === 'transfer' && target.bankAccountId) {
      const delta =
        target.toAccount === 'bank' && target.fromAccount !== 'bank'
          ? -target.amount
          : target.fromAccount === 'bank' && target.toAccount !== 'bank'
          ? target.amount
          : 0;
      if (delta !== 0) {
        const nowIso = new Date().toISOString();
        setPersonalBankAccounts((prev) =>
          prev.map((acct) => {
            if (acct.id !== target.bankAccountId) return acct;
            const updated: PersonalBankAccount = {
              ...acct,
              balance: Math.max(0, roundPeso(acct.balance + delta)),
              updatedAtIso: nowIso,
            };
            if (isApprovedSession && firebaseUser && isOnline) {
              void saveCloudPersonalBankAccount(firebaseUser.uid, updated).catch(
                (err) => console.error('Cloud bank balance revert error:', err)
              );
            }
            return updated;
          })
        );
      }
    }

    setPersonalTransactions((prev) => prev.filter((t) => t.id !== txId));
    if (isApprovedSession && firebaseUser && isOnline) {
      void deleteCloudPersonalTransaction(firebaseUser.uid, txId).catch((err) =>
        console.error('Cloud personal tx delete error:', err)
      );
    }
    showToast(`Deleted "${target.category}" entry`);
  };

  const handleSavePersonalBankAccount = (account: PersonalBankAccount) => {
    setPersonalBankAccounts((prev) => {
      const exists = prev.some((a) => a.id === account.id);
      return exists
        ? prev.map((a) => (a.id === account.id ? account : a))
        : [account, ...prev];
    });
    if (isApprovedSession && firebaseUser && isOnline) {
      void saveCloudPersonalBankAccount(firebaseUser.uid, account).catch(
        (err) => console.error('Cloud personal bank save error:', err)
      );
    }
    showToast(`Saved ${account.bankName} · ${account.nickname}`);
  };

  const handleDeletePersonalBankAccount = (accountId: string) => {
    const target = personalBankAccounts.find((a) => a.id === accountId);
    setPersonalBankAccounts((prev) => prev.filter((a) => a.id !== accountId));
    if (isApprovedSession && firebaseUser && isOnline) {
      void deleteCloudPersonalBankAccount(firebaseUser.uid, accountId).catch(
        (err) => console.error('Cloud personal bank delete error:', err)
      );
    }
    showToast(`Removed ${target?.nickname || 'account'}`);
  };

  const handleRecordPersonalTransfer = (params: {
    fromTarget: PersonalAccountTarget;
    fromBankId: string;
    toTarget: PersonalAccountTarget;
    toBankId: string;
    amount: number;
    date: string;
    notes: string;
  }) => {
    const amt = roundPeso(params.amount);
    if (amt <= 0) return;
    const nowIso = new Date().toISOString();
    const fromBank =
      params.fromTarget === 'bank'
        ? personalBankAccounts.find((b) => b.id === params.fromBankId)
        : undefined;
    const toBank =
      params.toTarget === 'bank'
        ? personalBankAccounts.find((b) => b.id === params.toBankId)
        : undefined;

    const bankIdRef = fromBank?.id || toBank?.id || '';
    const bankLabelRef =
      fromBank && toBank
        ? `${fromBank.bankName} -> ${toBank.bankName}`
        : fromBank
        ? `${fromBank.bankName} (${fromBank.nickname})`
        : toBank
        ? `${toBank.bankName} (${toBank.nickname})`
        : '';

    const tx: PersonalMoneyTransaction = {
      id: `ptx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'transfer',
      category: 'Transfer',
      fromAccount: params.fromTarget,
      toAccount: params.toTarget,
      bankAccountId: bankIdRef,
      bankAccountLabel: bankLabelRef,
      amount: amt,
      date: params.date || getTodayDateKey(),
      notes: params.notes.trim(),
      createdAtIso: nowIso,
    };

    if (fromBank || toBank) {
      setPersonalBankAccounts((prev) =>
        prev.map((acct) => {
          let nextBal = acct.balance;
          if (fromBank && acct.id === fromBank.id) {
            nextBal = Math.max(0, roundPeso(nextBal - amt));
          }
          if (toBank && acct.id === toBank.id) {
            nextBal = roundPeso(nextBal + amt);
          }
          if (nextBal === acct.balance) return acct;
          const updated: PersonalBankAccount = {
            ...acct,
            balance: nextBal,
            updatedAtIso: nowIso,
          };
          if (isApprovedSession && firebaseUser && isOnline) {
            void saveCloudPersonalBankAccount(firebaseUser.uid, updated).catch(
              (err) => console.error('Cloud transfer bank update error:', err)
            );
          }
          return updated;
        })
      );
    }

    setPersonalTransactions((prev) => [tx, ...prev]);
    if (isApprovedSession && firebaseUser && isOnline) {
      void saveCloudPersonalTransaction(firebaseUser.uid, tx).catch((err) =>
        console.error('Cloud personal transfer save error:', err)
      );
    }
    showToast(`Recorded transfer of ${formatPeso(amt)}`);
  };

  // --- Admin Member Approval Handlers ---
  const handleSwitchAccount = async () => {
    try {
      await signInWithGmail();
      showToast('Switched Google account');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to switch account.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast(msg);
      }
    }
  };

  const handleApproveMember = async (member: MemberAccount) => {
    if (!firebaseUser || !isAdminUser) return;
    try {
      await adminUpdateMember(member.uid, {
        status: 'approved',
        approvedBy: firebaseUser.email || '',
      });
      await refreshAdminDirectory();
      showToast(`Approved ${member.fullName} (${member.email})`);
    } catch (err) {
      console.error('Approve member error:', err);
      showToast('Could not approve member');
    }
  };

  const handleRejectMember = async (member: MemberAccount) => {
    if (!firebaseUser || !isAdminUser) return;
    try {
      await adminUpdateMember(member.uid, {
        status: 'rejected',
        approvedBy: firebaseUser.email || '',
      });
      await refreshAdminDirectory();
      showToast(`Declined ${member.fullName}`);
    } catch (err) {
      console.error('Decline member error:', err);
      showToast('Could not decline member');
    }
  };

  const handleUpdateMemberInfo = async (
    memberId: string,
    fullName: string,
    birthday: string,
    role: MemberRole
  ) => {
    if (!isAdminUser) return;
    try {
      await adminUpdateMember(memberId, { fullName, birthday, role });
      await refreshAdminDirectory();
      showToast('Updated member details');
    } catch (err) {
      console.error('Update member info error:', err);
      showToast('Could not update member info');
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    if (!isAdminUser) return;
    try {
      await adminDeleteMember(memberId);
      await refreshAdminDirectory();
      showToast('Removed member record');
    } catch (err) {
      console.error('Delete member error:', err);
      showToast('Could not remove member');
    }
  };

  const handleAddMemberInvite = async (
    fullName: string,
    email: string,
    birthday: string,
    role: MemberRole
  ) => {
    if (!firebaseUser || !isAdminUser) return;
    try {
      const normalized = email.trim().toLowerCase();
      const invite = await adminUpsertMemberInvite(firebaseUser.email || '', {
        fullName,
        email: normalized,
        birthday,
        role,
        status: 'approved',
      });
      const existingMember = membersList.find(
        (m) => m.email.toLowerCase() === normalized
      );
      if (existingMember) {
        await adminUpdateMember(existingMember.uid, {
          fullName,
          birthday,
          role,
          status: 'approved',
          inviteId: invite.id,
          approvedBy: firebaseUser.email || '',
        });
      }
      await refreshAdminDirectory();
      showToast(`Added & approved ${fullName} (${normalized})`);
    } catch (err) {
      console.error('Add member invite error:', err);
      showToast('Could not save member invite');
    }
  };

  const handleDeleteMemberInvite = async (inviteId: string) => {
    if (!isAdminUser) return;
    try {
      await adminDeleteMemberInvite(inviteId);
      await refreshAdminDirectory();
      showToast('Removed pre-approved member invite');
    } catch (err) {
      console.error('Delete invite error:', err);
      showToast('Could not delete invite');
    }
  };

  // --- Admin Sector Management Handlers ---
  const handleUpdateMemberFull = async (
    memberId: string,
    updates: {
      fullName: string;
      birthday: string;
      role: MemberRole;
      adminRole: UserPermissionRole;
      sector: EmployeeSector;
      classification: string;
      accountActive: boolean;
    }
  ) => {
    if (!isPayrollAdmin) return;
    try {
      await adminUpdateMember(memberId, updates);
      await refreshAdminDirectory();
      showToast('Updated employee sector & role settings');
    } catch (err) {
      console.error('Update member full error:', err);
      showToast('Could not update employee profile');
    }
  };

  const handleToggleAccountActive = async (member: MemberAccount) => {
    if (!isPayrollAdmin) return;
    const nextActive = member.accountActive === false;
    try {
      await adminUpdateMember(member.uid, { accountActive: nextActive });
      await refreshAdminDirectory();
      showToast(
        `${nextActive ? 'Activated' : 'Deactivated'} ${member.fullName}`
      );
    } catch (err) {
      console.error('Toggle active error:', err);
      showToast('Could not change account status');
    }
  };

  const handleAddUserInviteFull = async (input: {
    fullName: string;
    email: string;
    birthday: string;
    role: MemberRole;
    adminRole: UserPermissionRole;
    sector: EmployeeSector;
    classification: string;
    accountActive: boolean;
  }) => {
    if (!firebaseUser || !isSystemAdmin) return;
    try {
      const normalized = input.email.trim().toLowerCase();
      const invite = await adminUpsertMemberInvite(firebaseUser.email || '', {
        fullName: input.fullName,
        email: normalized,
        birthday: input.birthday,
        role: input.role,
        adminRole: input.adminRole,
        sector: input.sector,
        classification: input.classification,
        accountActive: input.accountActive,
        status: 'approved',
      });
      const existingMember = membersList.find(
        (m) => m.email.toLowerCase() === normalized
      );
      if (existingMember) {
        await adminUpdateMember(existingMember.uid, {
          fullName: input.fullName,
          birthday: input.birthday,
          role: input.role,
          adminRole: input.adminRole,
          sector: input.sector,
          classification: input.classification,
          accountActive: input.accountActive,
          status: 'approved',
          inviteId: invite.id,
          approvedBy: firebaseUser.email || '',
        });
      }
      await refreshAdminDirectory();
      showToast(`Added ${input.fullName} to ${input.sector} sector`);
    } catch (err) {
      console.error('Add sector user invite error:', err);
      showToast('Could not add user');
    }
  };

  const handleSaveSystemConfig = async (cfg: SystemPrivatePayrollConfig) => {
    if (!firebaseUser || !isPayrollAdmin) return;
    try {
      await saveSystemPrivatePayrollConfig(
        cfg,
        firebaseUser.email || memberAccount?.fullName || 'Payroll Admin'
      );
      setSystemPrivateConfig(cfg);
      showToast('Saved system statutory & DOLE configuration');
    } catch (err) {
      console.error('Save system private config error:', err);
      showToast('Could not save statutory configuration');
    }
  };

  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);

  const activeScopeLabel =
    payrollScope === 'quincenas'
      ? 'Quincenas (1–15)'
      : payrollScope === 'katapusan'
      ? `Katapusan (16–${daysInMonth})`
      : `Whole Month (1–${daysInMonth})`;

  const scopedWorkingDays =
    payrollScope === 'quincenas'
      ? calc.quincenas.workingDays
      : payrollScope === 'katapusan'
      ? calc.katapusan.workingDays
      : calc.totalWorkingDays;

  const scopedRegularSalary =
    payrollScope === 'quincenas'
      ? calc.quincenas.regularSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.regularSalary
      : calc.totalRegularSalary;

  const scopedObEarnings =
    payrollScope === 'quincenas'
      ? calc.quincenas.obSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.obSalary
      : calc.totalObEarnings;

  const scopedGratuityEarnings =
    payrollScope === 'quincenas'
      ? calc.quincenas.gratuityPay
      : payrollScope === 'katapusan'
      ? calc.katapusan.gratuityPay
      : calc.totalGratuityPay;

  const scopedObDays =
    payrollScope === 'quincenas'
      ? calc.quincenas.obDays
      : payrollScope === 'katapusan'
      ? calc.katapusan.obDays
      : calc.totalObDays;

  const scopedOtDays =
    payrollScope === 'quincenas'
      ? calc.quincenas.otDays
      : payrollScope === 'katapusan'
      ? calc.katapusan.otDays
      : calc.totalOtDays;

  const scopedOtOrCtoEarnings =
    calc.employmentType === 'job_order'
      ? payrollScope === 'quincenas'
        ? calc.quincenas.otSalary
        : payrollScope === 'katapusan'
        ? calc.katapusan.otSalary
        : calc.totalOtEarnings
      : payrollScope === 'quincenas'
      ? calc.quincenas.ctoOffsetPay
      : payrollScope === 'katapusan'
      ? calc.katapusan.ctoOffsetPay
      : calc.totalCtoOffsetPay;

  const remainingToGoal = Math.max(
    0,
    savings.savingsTarget - savings.accumulatedSavings
  );

  const scopedTakeHome =
    payrollScope === 'quincenas'
      ? calc.quincenas.expectedNetSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.expectedNetSalary
      : calc.totalExpectedTakeHome;

  const scopedExpenses =
    payrollScope === 'quincenas'
      ? calc.quincenas.totalExpenses
      : payrollScope === 'katapusan'
      ? calc.katapusan.totalExpenses
      : calc.totalMonthlyExpenses;

  const scopedSuggestedSavings =
    payrollScope === 'quincenas'
      ? calc.quincenas.suggestedSavings
      : payrollScope === 'katapusan'
      ? calc.katapusan.suggestedSavings
      : calc.totalSuggestedSavings;

  const scopedSuggestedEmergency =
    payrollScope === 'quincenas'
      ? calc.quincenas.suggestedEmergencyFund
      : payrollScope === 'katapusan'
      ? calc.katapusan.suggestedEmergencyFund
      : calc.totalSuggestedEmergency;

  const scopedRemainingBalance =
    payrollScope === 'quincenas'
      ? calc.quincenas.remainingBalance
      : payrollScope === 'katapusan'
      ? calc.katapusan.remainingBalance
      : calc.totalRemainingBalance;

  const scopedAvailableSpending =
    payrollScope === 'quincenas'
      ? calc.quincenas.availableSpendingMoney
      : payrollScope === 'katapusan'
      ? calc.katapusan.availableSpendingMoney
      : calc.totalAvailableSpending;

  const employeeFullName =
    (savings.fullName || '').trim() || 'Personal Payroll Account';

  const landbankMonthNetDeducted = useMemo(() => {
    return walletTransactions
      .filter(
        (tx) =>
          tx.card === 'landbank_payroll' &&
          tx.monthKey === monthState.monthKey
      )
      .reduce(
        (sum, tx) => (tx.action === 'withdraw' ? sum + tx.amount : sum - tx.amount),
        0
      );
  }, [walletTransactions, monthState.monthKey]);

  const primaryNavItems: { key: TabKey; label: string; icon: React.ReactNode }[] =
    effectiveSector === 'personal'
      ? [
          {
            key: 'personal_dashboard',
            label: 'Personal Money',
            icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'personal_income',
            label: 'Money-In',
            icon: <TrendingUp className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'personal_expenses',
            label: 'Personal Expenses',
            icon: <Receipt className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'personal_wallet',
            label: 'Wallet & Funds',
            icon: <Wallet className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'personal_banks',
            label: 'Banks & Cards',
            icon: <CreditCard className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'personal_reports',
            label: 'Personal Reports',
            icon: <FileText className="w-4 h-4 shrink-0" />,
          },
        ]
      : effectiveSector === 'private'
      ? [
          {
            key: 'private_dashboard',
            label: 'Private Dashboard',
            icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'private_payroll',
            label: 'Payroll & Calendar',
            icon: <Calendar className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'private_holidays',
            label: 'Holiday Pay',
            icon: <Sparkles className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'private_13th',
            label: '13th Month Pay',
            icon: <Gift className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'private_benefits',
            label: 'Benefits Tracker',
            icon: <HeartHandshake className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'private_budget',
            label: 'Expenses',
            icon: <Receipt className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'private_wallet',
            label: 'Wallet',
            icon: <Wallet className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'private_reports',
            label: 'Reports',
            icon: <FileText className="w-4 h-4 shrink-0" />,
          },
          {
            key: 'personal_dashboard',
            label: 'Personal Money',
            icon: <CreditCard className="w-4 h-4 shrink-0" />,
          },
        ]
      : [
          { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
          { key: 'calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4 shrink-0" /> },
          { key: 'expenses', label: 'Expenses', icon: <Receipt className="w-4 h-4 shrink-0" /> },
          { key: 'savings', label: 'Savings & 3D', icon: <PiggyBank className="w-4 h-4 shrink-0" /> },
          { key: 'wallet', label: 'Wallet', icon: <Wallet className="w-4 h-4 shrink-0" /> },
          { key: 'reports', label: 'Reports', icon: <FileText className="w-4 h-4 shrink-0" /> },
          {
            key: 'personal_dashboard',
            label: 'Personal Money',
            icon: <CreditCard className="w-4 h-4 shrink-0" />,
          },
        ];

  const secondaryNavItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    ...(isPayrollAdmin
      ? [
          {
            key: 'admin_sectors' as TabKey,
            label: 'Employee Sectors',
            icon: <Building2 className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(isAdminUser && effectiveSector === 'government'
      ? [
          {
            key: 'admin_expenses' as TabKey,
            label: 'Member Expenses',
            icon: <Users className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    { key: 'about', label: 'About & Guide', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
    { key: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  ];

  const personalNavTitles: Partial<Record<TabKey, string>> = {
    personal_dashboard: 'Personal Money Manager',
    personal_income: 'Personal Money-In',
    personal_expenses: 'Personal Expenses',
    personal_wallet: 'Personal Wallet & Funds',
    personal_banks: 'Personal Banks & Cards',
    personal_reports: 'Personal Money Reports',
  };

  const activeNavTitle =
    personalNavTitles[activeTab] ||
    [...primaryNavItems, ...secondaryNavItems].find(
      (item) => item.key === activeTab
    )?.label ||
    (effectiveSector === 'private'
      ? 'Private Dashboard'
      : effectiveSector === 'personal'
      ? 'Personal Money Manager'
      : 'Dashboard');

  const homeTabForSector: TabKey =
    effectiveSector === 'private'
      ? 'private_dashboard'
      : effectiveSector === 'personal'
      ? 'personal_dashboard'
      : 'dashboard';

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setIsMobileMenuOpen((prev) => !prev);
    } else {
      setIsSidebarCollapsed((prev) => !prev);
    }
  };

  const handleSelectNavTab = (tab: TabKey) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };

  const handleOpenAboutSection = (section: AboutSectionTab) => {
    setAboutSection(section);
    setActiveTab('about');
    setIsMobileMenuOpen(false);
  };

  if (
    !authReady ||
    !firebaseUser ||
    memberAccount?.status !== 'approved' ||
    memberAccount?.accountActive === false
  ) {
    return (
      <AuthGate
        authReady={authReady}
        firebaseUser={firebaseUser}
        memberAccount={memberAccount}
        authLoading={authLoading}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onSubmitMemberDetails={handleSubmitMemberDetails}
        onRefreshStatus={handleRefreshMemberStatus}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="print-app-shell min-h-screen flex bg-gradient-to-b from-[#e4f0ff] via-[#f2f8ff] to-[#ffffff] text-slate-900">
      {/* Mobile Drawer Backdrop */}
      {isMobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Side Menubar (Drawer on mobile, collapsible rail/sidebar on desktop) */}
      <aside
        aria-label="Primary Sidebar Navigation"
        className={`no-print fixed inset-y-0 left-0 z-50 flex flex-col bg-white/95 backdrop-blur-md border-r border-[#cce0ff] shadow-2xl lg:shadow-none transform transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 shrink-0 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } w-64 ${isSidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-64'}`}
      >
        {/* Sidebar Top Brand (Royal Blue Accent) */}
        <div
          className={`h-16 px-4 royal-header-bar text-white flex items-center shrink-0 ${
            isSidebarCollapsed ? 'lg:justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectNavTab(homeTabForSector)}
            title="SweldoFlow Dashboard"
            className="text-lg font-display font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {isSidebarCollapsed ? (
              <>
                <span className="lg:hidden">SweldoFlow</span>
                <span className="hidden lg:inline">SF</span>
              </>
            ) : (
              'SweldoFlow'
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-lg lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {primaryNavItems.map((item) => {
            const active =
              activeTab === item.key ||
              (item.key === 'personal_dashboard' &&
                effectiveSector !== 'personal' &&
                activeTab.startsWith('personal_'));
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectNavTab(item.key)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap border ${
                  isSidebarCollapsed ? 'lg:justify-center lg:px-2' : ''
                } ${
                  active
                    ? 'bg-gradient-to-r from-[#1262d6] to-[#1e81f4] text-white font-semibold border-blue-600 shadow-xs'
                    : 'border-transparent text-slate-700 hover:bg-blue-50 hover:text-blue-900'
                }`}
              >
                {item.icon}
                <span className={isSidebarCollapsed ? 'lg:hidden' : 'truncate'}>
                  {item.label}
                </span>
              </button>
            );
          })}

          <div className="my-3 border-t border-blue-100" />

          {secondaryNavItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectNavTab(item.key)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap border ${
                  isSidebarCollapsed ? 'lg:justify-center lg:px-2' : ''
                } ${
                  active
                    ? 'bg-gradient-to-r from-[#1262d6] to-[#1e81f4] text-white font-semibold border-blue-600 shadow-xs'
                    : 'border-transparent text-slate-700 hover:bg-blue-50 hover:text-blue-900'
                }`}
              >
                {item.icon}
                <span className={isSidebarCollapsed ? 'lg:hidden' : 'truncate'}>
                  {item.label}
                </span>
              </button>
            );
          })}

          <div className="pt-2">
            <PWAInstallButton
              variant="sidebar"
              collapsed={isSidebarCollapsed}
              onAction={() => setIsMobileMenuOpen(false)}
            />
          </div>
        </nav>

        {/* Sidebar Footer Profile & Admin Sector Switcher */}
        <div
          className={`p-3 border-t border-blue-100 space-y-2 shrink-0 ${
            isSidebarCollapsed ? 'lg:hidden' : ''
          }`}
        >
          {isPayrollAdmin && (
            <div className="p-1.5 rounded-xl bg-sky-50 border border-sky-200 grid grid-cols-3 gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setAdminSectorWorkspaceView('government');
                  setActiveTab('dashboard');
                  setIsMobileMenuOpen(false);
                }}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg font-bold transition-colors ${
                  effectiveSector === 'government'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Landmark className="w-3 h-3 shrink-0" />
                Gov
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminSectorWorkspaceView('private');
                  setActiveTab('private_dashboard');
                  setIsMobileMenuOpen(false);
                }}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg font-bold transition-colors ${
                  effectiveSector === 'private'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Building2 className="w-3 h-3 shrink-0" />
                Private
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminSectorWorkspaceView('personal');
                  setActiveTab('personal_dashboard');
                  setIsMobileMenuOpen(false);
                }}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg font-bold transition-colors ${
                  effectiveSector === 'personal'
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Wallet className="w-3 h-3 shrink-0" />
                Personal
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleSelectNavTab('settings')}
            className="w-full text-left px-3 py-2 rounded-xl bg-blue-50/80 hover:bg-blue-100/80 border border-blue-100 transition-colors"
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-blue-700">
              {effectiveSector === 'private'
                ? 'Private Sector'
                : effectiveSector === 'personal'
                ? 'Personal Mode'
                : 'Government Sector'}
            </span>
            <span className="block text-xs font-bold text-slate-900 truncate">
              {employeeFullName}
            </span>
          </button>
        </div>
      </aside>

      {/* Right Workspace Column */}
      <div className="print-workspace-col flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Royal Blue Top Header Bar with Hamburger Button */}
        <header className="no-print sticky top-0 z-30 royal-header-bar text-white border-b border-blue-700/40 shadow-sm">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
            {/* Zone 1: Hamburger Button + Active View Title */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={handleToggleSidebar}
                aria-label="Toggle left sidebar menu"
                aria-expanded={isMobileMenuOpen || !isSidebarCollapsed}
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-white/25 bg-white/15 text-white hover:bg-white/25 transition-colors shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2 min-w-0 text-sm">
                <button
                  type="button"
                  onClick={() => handleSelectNavTab(homeTabForSector)}
                  className="font-display font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 lg:hidden"
                >
                  SweldoFlow
                </button>
                <span className="text-blue-200 lg:hidden" aria-hidden="true">
                  /
                </span>
                <span className="font-bold text-white truncate">
                  {activeNavTitle}
                </span>
              </div>
            </div>

            {/* Zone 2: Install App + Quick Guide / Settings Action */}
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton variant="header" />
              <button
                type="button"
                onClick={() => handleSelectNavTab('about')}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
                  activeTab === 'about'
                    ? 'bg-white text-blue-800 border-white shadow-xs'
                    : 'text-white bg-white/15 hover:bg-white/25 border-white/25'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                About & Guide
              </button>
              <button
                type="button"
                onClick={() => handleSelectNavTab('settings')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
                  activeTab === 'settings'
                    ? 'bg-white text-blue-800 border-white shadow-xs'
                    : 'text-white bg-white/15 hover:bg-white/25 border-white/25'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="print-main-content flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7 pb-8 space-y-6 sm:space-y-7">
        {/* Toast Feedback */}

        {toastMsg && (
          <div className="no-print fixed top-20 right-4 z-40 max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-lg">
            {toastMsg}
          </div>
        )}

        {/* Active View Routing */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 sm:space-y-7">
            {/* Payroll Budget Planner Hero + Quincenas/Katapusan + Quick Actions (Matching Picture Panel 1) */}
            <div className="rounded-2xl overflow-hidden border border-[#b9d4ff] bg-white shadow-sm">
              {/* Vibrant Royal Blue Hero Header */}
              <div className="royal-hero-panel text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative overflow-hidden">
                <div
                  className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10"
                  aria-hidden="true"
                />
                <div className="relative space-y-2 max-w-2xl">
                  <p className="text-xs font-semibold text-blue-100">
                    {monthLabel} · {activeScopeLabel} · {EMPLOYMENT_TYPE_LABELS[calc.employmentType]} · Rate{' '}
                    {formatPeso(monthState.dailyRate)} · {scopedWorkingDays} Days
                  </p>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                      Payroll Budget Planner
                    </h1>
                    <span className="text-xs sm:text-sm font-bold text-[#fde047] tracking-wide">
                      Plan • Budget • Save
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm italic font-medium text-blue-100">
                    Smart Budget, Secure Future! — Know your 15th & 30th pay before payday arrives.
                  </p>
                </div>

                {/* Period Scope Switcher */}
                <div className="relative flex flex-col items-stretch lg:items-end gap-2.5 shrink-0">
                  <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-white/15 border border-white/25 rounded-xl w-full sm:w-auto">
                    {(
                      [
                        ['whole_month', 'Whole Month', `1–${daysInMonth}`],
                        ['quincenas', 'Quincenas', '1–15'],
                        ['katapusan', 'Katapusan', `16–${daysInMonth}`],
                      ] as const
                    ).map(([key, title, range]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPayrollScope(key)}
                        className={`px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center leading-tight min-w-0 ${
                          payrollScope === key
                            ? 'bg-white text-blue-800 shadow-xs font-bold'
                            : 'text-blue-50 hover:bg-white/15'
                        }`}
                      >
                        <span className="block sm:inline truncate">{title}</span>
                        <span className="block sm:inline sm:ml-1 text-[10px] sm:text-xs font-mono opacity-80">
                          ({range})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Lower Hero Cards: Quincenas + Katapusan + Total Monthly Income + CTA + 4 Quick Tiles */}
              <div className="p-4 sm:p-6 space-y-4 bg-gradient-to-b from-[#edf5ff] to-white">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                  {/* Quincenas (15th) Card */}
                  <div
                    className={`md:col-span-4 rounded-2xl bg-white border border-blue-200 p-4 shadow-xs flex items-center gap-3.5 transition-opacity ${
                      payrollScope === 'katapusan' ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1262d6] to-[#2889f8] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-slate-600 block truncate">
                        Quincenas (15th)
                      </span>
                      <div className="text-xl sm:text-2xl font-mono font-extrabold text-slate-900">
                        {formatPeso(calc.quincenas.expectedNetSalary)}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {calc.quincenas.workingDays} regular days ·{' '}
                        {calc.employmentType === 'job_order'
                          ? `${calc.quincenas.otDays}d OT`
                          : `${calc.quincenas.otHours}h CTO`}
                        {calc.quincenas.gratuityPay > 0
                          ? ` · +${formatPeso(calc.quincenas.gratuityPay)} Gratuity`
                          : ''}
                      </span>
                    </div>
                  </div>

                  {/* Katapusan (30th) Card */}
                  <div
                    className={`md:col-span-4 rounded-2xl bg-white border border-blue-200 p-4 shadow-xs flex items-center gap-3.5 transition-opacity ${
                      payrollScope === 'quincenas' ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1262d6] to-[#2889f8] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-slate-600 block truncate">
                        Katapusan ({daysInMonth}th)
                      </span>
                      <div className="text-xl sm:text-2xl font-mono font-extrabold text-slate-900">
                        {formatPeso(calc.katapusan.expectedNetSalary)}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {calc.katapusan.workingDays} regular days ·{' '}
                        {calc.employmentType === 'job_order'
                          ? `${calc.katapusan.otDays}d OT`
                          : `${calc.katapusan.otHours}h CTO`}
                        {calc.katapusan.gratuityPay > 0
                          ? ` · +${formatPeso(calc.katapusan.gratuityPay)} Gratuity`
                          : ''}
                      </span>
                    </div>
                  </div>

                  {/* Total Monthly Income Card with Gold Coin Accent */}
                  <div className="md:col-span-4 rounded-2xl bg-white border border-blue-200 p-4 shadow-xs flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#f59e0b] to-[#eab308] text-white flex items-center justify-center shrink-0 shadow-xs font-mono font-extrabold text-lg">
                      ₱
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-slate-600 block truncate">
                        {payrollScope === 'whole_month'
                          ? 'Total Monthly Income'
                          : `${activeScopeLabel} Income`}
                      </span>
                      <div className="text-xl sm:text-2xl font-mono font-extrabold text-blue-700">
                        {formatPeso(scopedTakeHome)}
                      </div>
                      <span className="text-[11px] text-slate-500 block truncate">
                        (+ OT: {formatPeso(scopedOtOrCtoEarnings)}
                        {scopedObEarnings > 0 ? ` · OB ${formatPeso(scopedObEarnings)}` : ''}
                        {scopedGratuityEarnings > 0 ? ` · Gratuity ${formatPeso(scopedGratuityEarnings)}` : ''})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Primary CTA Row */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleGenerateBudget}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm sm:text-base font-extrabold text-white royal-cta-btn rounded-xl transition-all whitespace-nowrap"
                  >
                    <Calculator className="w-4 h-4" />
                    GENERATE MY BUDGET
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDashboardReceiptOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-bold text-blue-800 bg-white border border-blue-200 hover:bg-blue-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    <Receipt className="w-4 h-4" />
                    View Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectNavTab('calendar')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-bold text-slate-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    Edit Attendance
                  </button>
                </div>

                {/* 4 Quick Action Shortcut Tiles (Matching Panel 1 Bottom Row) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleSelectNavTab('calendar')}
                    className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-center space-y-1.5 shadow-2xs transition-colors"
                  >
                    <Calendar className="w-5 h-5 text-blue-600 mx-auto" />
                    <span className="block text-xs font-semibold text-slate-800">
                      Calendar Attendance
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectNavTab('savings')}
                    className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-center space-y-1.5 shadow-2xs transition-colors"
                  >
                    <PiggyBank className="w-5 h-5 text-emerald-600 mx-auto" />
                    <span className="block text-xs font-semibold text-slate-800">
                      Savings Tracker
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectNavTab('wallet')}
                    className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-center space-y-1.5 shadow-2xs transition-colors"
                  >
                    <Wallet className="w-5 h-5 text-amber-600 mx-auto" />
                    <span className="block text-xs font-semibold text-slate-800">
                      Digital Wallet
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectNavTab('reports')}
                    className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-center space-y-1.5 shadow-2xs transition-colors"
                  >
                    <FileText className="w-5 h-5 text-indigo-600 mx-auto" />
                    <span className="block text-xs font-semibold text-slate-800">
                      Reports & PDF
                    </span>
                  </button>
                </div>
              </div>

              {/* Bottom Hero Slogan Strip */}
              <div className="royal-header-bar px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 text-white">
                <span className="text-xs font-semibold text-blue-50">
                  Budget wisely today, for a better tomorrow.
                </span>
                <TrendingUp className="w-4 h-4 text-[#fde047] shrink-0" />
              </div>
            </div>

            {/* Budget Result Side-by-Side Comparison (Matching Picture Panel 5) */}
            <BudgetResultStrip
              calc={calc}
              payrollScope={payrollScope}
              onOpenWallet={() => handleSelectNavTab('wallet')}
              onOpenExpenses={() => handleSelectNavTab('expenses')}
            />

            {/* 6 Required Payday Dashboard KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              <div
                className={`glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-1.5 min-w-0 transition-opacity ${
                  payrollScope === 'katapusan' ? 'opacity-55' : ''
                }`}
              >
                <span className="text-xs font-medium text-slate-500 block">
                  Expected Salary – Quincenas (1–15)
                </span>
                <div className="text-xl sm:text-2xl font-mono font-bold text-slate-900">
                  {formatPeso(calc.quincenas.expectedNetSalary)}
                </div>
                <p className="text-xs text-slate-500">
                  {calc.quincenas.workingDays} regular days ·{' '}
                  {calc.employmentType === 'job_order'
                    ? `${calc.quincenas.otDays}d weekend OT`
                    : `${calc.quincenas.otHours}h CTO`}
                </p>
              </div>

              <div
                className={`glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-1.5 min-w-0 transition-opacity ${
                  payrollScope === 'quincenas' ? 'opacity-55' : ''
                }`}
              >
                <span className="text-xs font-medium text-slate-500 block">
                  Expected Salary – Katapusan (16–{daysInMonth})
                </span>
                <div className="text-xl sm:text-2xl font-mono font-bold text-slate-900">
                  {formatPeso(calc.katapusan.expectedNetSalary)}
                </div>
                <p className="text-xs text-slate-500">
                  {calc.katapusan.workingDays} regular days ·{' '}
                  {calc.employmentType === 'job_order'
                    ? `${calc.katapusan.otDays}d weekend OT`
                    : `${calc.katapusan.otHours}h CTO`}
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-1.5 min-w-0">
                <span className="text-xs font-medium text-slate-500 block">
                  {payrollScope === 'whole_month'
                    ? 'Total Monthly Income (Take-Home)'
                    : `${activeScopeLabel} Take-Home`}
                </span>
                <div className="text-xl sm:text-2xl font-mono font-bold text-sky-700">
                  {formatPeso(scopedTakeHome)}
                </div>
                <p className="text-xs text-slate-500">
                  Regular {formatPeso(scopedRegularSalary)} +{' '}
                  {calc.employmentType === 'job_order'
                    ? `OT ${formatPeso(scopedOtOrCtoEarnings)}`
                    : `CTO ${formatPeso(scopedOtOrCtoEarnings)}`}
                  {scopedObEarnings > 0 ? ` + OB ${formatPeso(scopedObEarnings)}` : ''}
                  {calc.totalHolidayPay > 0 ? ` + Hol ${formatPeso(calc.totalHolidayPay)}` : ''}
                  {scopedGratuityEarnings > 0 ? ` + Gratuity ${formatPeso(scopedGratuityEarnings)}` : ''}
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-1.5 min-w-0">
                <span className="text-xs font-medium text-slate-500 block">
                  {payrollScope === 'whole_month'
                    ? 'Total Monthly Expenses'
                    : `${activeScopeLabel} Expenses`}
                </span>
                <div className="text-xl sm:text-2xl font-mono font-bold text-orange-600">
                  {formatPeso(scopedExpenses)}
                </div>
                <p className="text-xs text-slate-500">
                  15th bills {formatPeso(calc.quincenas.totalExpenses)} · {daysInMonth}th{' '}
                  {formatPeso(calc.katapusan.totalExpenses)}
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-1.5 min-w-0">
                <span className="text-xs font-medium text-slate-500 block">
                  Savings & Emergency Fund (Remaining to Goal)
                </span>
                <div className="text-xl sm:text-2xl font-mono font-bold text-emerald-700">
                  {formatPeso(savings.accumulatedSavings)}
                </div>
                <p className="text-xs text-slate-500">
                  Remaining to Goal: <strong className="font-mono">{formatPeso(remainingToGoal)}</strong> · Emergency:{' '}
                  <strong className="font-mono text-amber-700">{formatPeso(savings.emergencyFund)}</strong>
                </p>
              </div>

              <div className="navy-glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-1.5 text-white min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-sky-300 block truncate">
                    Final Remaining Balance ({activeScopeLabel})
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('wallet')}
                    className="text-[11px] font-semibold text-yellow-300 hover:text-yellow-200 underline whitespace-nowrap shrink-0"
                  >
                    Wallet
                  </button>
                </div>
                <div className="text-xl sm:text-2xl font-mono font-bold text-white">
                  {formatPeso(scopedAvailableSpending)}
                </div>
                <p className="text-xs text-sky-200">
                  {landbankMonthNetDeducted !== 0
                    ? `Landbank Wallet left: ${formatPeso(
                        scopedAvailableSpending - landbankMonthNetDeducted
                      )} (short/taken ${formatPeso(landbankMonthNetDeducted)})`
                    : `After bills only (before savings/emergency): ${formatPeso(
                        scopedRemainingBalance
                      )}`}
                </p>
              </div>
            </div>

            {/* Dashboard: Remaining Savings, Emergency Fund & OT / OB Tracker */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Remaining Savings & Emergency Fund Card */}
              <div className="lg:col-span-6 glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <PiggyBank className="w-4 h-4 text-emerald-600 shrink-0" />
                    <h2 className="text-sm font-bold text-slate-900">
                      Remaining Savings & Emergency Fund Overview
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('savings')}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0"
                  >
                    Open Savings Table
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 space-y-0.5 min-w-0">
                    <span className="text-[11px] text-slate-500 block truncate">
                      Savings Fund
                    </span>
                    <span className="font-mono font-bold text-sm text-emerald-700 block truncate">
                      {formatPeso(savings.accumulatedSavings)}
                    </span>
                    <span className="text-[10px] text-slate-500 block truncate">
                      Plan: {formatPeso(scopedSuggestedSavings)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 space-y-0.5 min-w-0">
                    <span className="text-[11px] text-slate-500 block truncate">
                      Remaining Goal
                    </span>
                    <span className="font-mono font-bold text-sm text-sky-700 block truncate">
                      {formatPeso(remainingToGoal)}
                    </span>
                    <span className="text-[10px] text-slate-500 block truncate">
                      Goal: {formatPeso(savings.savingsTarget)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 space-y-0.5 min-w-0">
                    <span className="text-[11px] text-slate-500 block truncate">
                      Emergency Fund
                    </span>
                    <span className="font-mono font-bold text-sm text-amber-800 block truncate">
                      {formatPeso(savings.emergencyFund)}
                    </span>
                    <span className="text-[10px] text-slate-500 block truncate">
                      Plan: {formatPeso(scopedSuggestedEmergency)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 text-white space-y-0.5 min-w-0">
                    <span className="text-[11px] text-sky-300 block truncate">
                      Combined Reserve
                    </span>
                    <span className="font-mono font-bold text-sm text-white block truncate">
                      {formatPeso(savings.accumulatedSavings + savings.emergencyFund)}
                    </span>
                    <span className="text-[10px] text-slate-300 block truncate">
                      Savings + Emg
                    </span>
                  </div>
                </div>
              </div>

              {/* OT & OB Dashboard Card */}
              <div className="lg:col-span-6 glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Briefcase className="w-4 h-4 text-indigo-600 shrink-0" />
                    <h2 className="text-sm font-bold text-slate-900">
                      OT & OB Attendance Summary ({monthLabel})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0"
                  >
                    Add OT / OB Event
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-orange-800 truncate">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        OT (Overtime)
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded bg-orange-600 text-white shrink-0">
                        OT
                      </span>
                    </div>
                    <div className="text-base font-mono font-bold text-slate-900">
                      {calc.employmentType === 'job_order'
                        ? `${formatPeso(scopedOtOrCtoEarnings)} (${scopedOtDays}d)`
                        : `${calc.totalCtoEarnedHours}h CTO`}
                    </div>
                    <span className="text-[11px] text-slate-600 block">
                      15th: {calc.quincenas.otDays}d · 30th: {calc.katapusan.otDays}d
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-800 truncate">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        OB (Official Business)
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded bg-indigo-600 text-white shrink-0">
                        OB
                      </span>
                    </div>
                    <div className="text-base font-mono font-bold text-slate-900">
                      {formatPeso(scopedObEarnings)} ({scopedObDays}d)
                    </div>
                    <span className="text-[11px] text-slate-600 block">
                      15th: {calc.quincenas.obDays}d · 30th: {calc.katapusan.obDays}d
                    </span>
                  </div>
                </div>

                {(calc.monthEvents.length > 0 || calc.totalHolidayDays > 0) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {calc.totalHolidayDays > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('calendar')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-purple-50 border-purple-200 text-purple-900 hover:bg-purple-100 text-[11px] font-semibold transition-colors"
                      >
                        <span className="px-1 py-0.2 rounded text-[10px] font-extrabold text-white bg-purple-600">
                          HOLIDAY
                        </span>
                        <span>
                          {calc.totalHolidayDays}{' '}
                          {calc.totalHolidayDays === 1 ? 'day' : 'days'} stamped
                        </span>
                      </button>
                    )}
                    {calc.monthEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setActiveTab('calendar')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                          ev.type === 'OT'
                            ? 'bg-orange-50 border-orange-200 text-orange-900 hover:bg-orange-100'
                            : ev.type === 'OB'
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-900 hover:bg-indigo-100'
                            : 'bg-purple-50 border-purple-200 text-purple-900 hover:bg-purple-100'
                        }`}
                      >
                        <span
                          className={`px-1 py-0.2 rounded text-[10px] font-extrabold text-white ${
                            ev.type === 'OT'
                              ? 'bg-orange-600'
                              : ev.type === 'OB'
                              ? 'bg-indigo-600'
                              : 'bg-purple-600'
                          }`}
                        >
                          {ev.type}
                        </span>
                        <span>{ev.date.slice(5)}</span>
                        <span className="truncate max-w-[120px]">{ev.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Chart Visualization Mode Switch: 3D Chart vs Classic */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Budget & Payday Visualization ({activeScopeLabel})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Switch between interactive 3D Budget Towers and Classic 2D comparison bars
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl self-start">
                  <button
                    type="button"
                    onClick={() => setChartMode('3d')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      chartMode === '3d'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    3D Chart
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('classic')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      chartMode === 'classic'
                        ? 'bg-white text-sky-700 shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    Classic
                  </button>
                </div>
              </div>

              {chartMode === '3d' ? (
                <Suspense
                  fallback={
                    <div className="h-[340px] glass-panel rounded-2xl p-6 flex items-center justify-center text-xs text-slate-500">
                      Loading 3D Chart...
                    </div>
                  }
                >
                  <Budget3DScene
                    quincenasIncome={
                      payrollScope === 'katapusan'
                        ? 0
                        : calc.quincenas.expectedNetSalary
                    }
                    katapusanIncome={
                      payrollScope === 'quincenas'
                        ? 0
                        : calc.katapusan.expectedNetSalary
                    }
                    totalExpenses={scopedExpenses}
                    totalSavings={scopedSuggestedSavings + scopedSuggestedEmergency}
                    remainingSpending={scopedAvailableSpending}
                  />
                </Suspense>
              ) : (
                <ClassicBudgetChart
                  quincenasIncome={
                    payrollScope === 'katapusan'
                      ? 0
                      : calc.quincenas.expectedNetSalary
                  }
                  katapusanIncome={
                    payrollScope === 'quincenas'
                      ? 0
                      : calc.katapusan.expectedNetSalary
                  }
                  totalExpenses={scopedExpenses}
                  totalSavings={scopedSuggestedSavings + scopedSuggestedEmergency}
                  remainingSpending={scopedAvailableSpending}
                />
              )}
            </div>

            {/* Financial Charts */}
            <DashboardCharts calc={calc} savings={savings} />

            {/* Payday Answers Card */}
            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Your Pre-Payday Financial Answers
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live answers calculated from your {monthLabel} calendar and expense assignments
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0"
                >
                  Open Bondpaper & PDF Report
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1">
                  <span className="text-slate-500 block">
                    1. Receive on the 15th?
                  </span>
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {formatPeso(calc.quincenas.expectedNetSalary)}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1">
                  <span className="text-slate-500 block">
                    2. Receive on the 30th?
                  </span>
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {formatPeso(calc.katapusan.expectedNetSalary)}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1">
                  <span className="text-slate-500 block">
                    {calc.employmentType === 'job_order'
                      ? '3. Overtime Earnings?'
                      : '3. CTO Earned / Used?'}
                  </span>
                  <span className="font-mono font-bold text-sm text-orange-700">
                    {calc.employmentType === 'job_order'
                      ? `${formatPeso(calc.totalOtEarnings)} (${calc.totalOtDays} Sat/Sun days)`
                      : `${calc.totalCtoEarnedHours}h earned · ${calc.totalCtoUsedHours}h used`}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1">
                  <span className="text-slate-500 block">
                    4. Savings + Emergency (Settings)?
                  </span>
                  <span className="font-mono font-bold text-sm text-emerald-700">
                    {formatPeso(calc.totalSuggestedSavings)} /{' '}
                    {formatPeso(calc.totalSuggestedEmergency)}
                  </span>
                </div>
              </div>
            </div>

            {/* Yearly Remaining Balance Total (Quincenas, Katapusan, Whole Month) */}
            <Suspense fallback={<TabLoadingFallback />}>
              <YearlyBalanceSummary
                monthState={monthState}
                savedMonths={savedMonths}
                expenses={expenses}
                savings={savings}
                benefitsConfig={benefitsConfig}
                importantEvents={importantEvents}
                payrollScope={payrollScope}
                onChangeScope={setPayrollScope}
                onSelectMonth={(year, month) => {
                  handleChangeMonthYear(year, month);
                  setActiveTab('calendar');
                  showToast(`Opened ${MONTH_NAMES[month - 1]} ${year}`);
                }}
              />
            </Suspense>
          </div>
        )}

        {activeTab === 'calendar' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PayrollCalendar
              monthState={monthState}
              calc={calc}
              importantEvents={importantEvents}
              payrollScope={payrollScope}
              onChangeScope={setPayrollScope}
              onChangeMonthYear={handleChangeMonthYear}
              onUpdateState={setMonthState}
              onOpenSettings={() => setActiveTab('settings')}
            />
          </Suspense>
        )}

        {activeTab === 'expenses' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <ExpensePlanner
              expenses={expenses}
              monthState={monthState}
              savings={savings}
              benefitsConfig={benefitsConfig}
              importantEvents={importantEvents}
              generatedBudgets={generatedBudgets}
              payrollScope={payrollScope}
              onSaveAndGenerateMonth={handleSaveAndGenerateMonth}
              onDeleteGeneratedBudget={handleDeleteGeneratedBudget}
            />
          </Suspense>
        )}

        {activeTab === 'savings' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <SavingsDashboard
              savings={savings}
              generatedBudgets={generatedBudgets}
              onLoadGeneratedBudget={(mKey, scope) => {
                const [yStr, mStr] = mKey.split('-');
                handleChangeMonthYear(Number(yStr), Number(mStr));
                setPayrollScope(scope);
                setActiveTab('expenses');
                showToast(`Opened ${mKey} budget`);
              }}
              onDeleteGeneratedBudget={handleDeleteGeneratedBudget}
              onOpenSettings={() => setActiveTab('settings')}
            />
          </Suspense>
        )}

        {activeTab === 'wallet' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <WalletPanel
              monthState={monthState}
              calc={calc}
              savings={savings}
              payrollScope={payrollScope}
              generatedBudgets={generatedBudgets}
              transactions={walletTransactions}
              onAddTransaction={handleAddWalletTransaction}
              onDeleteTransaction={handleDeleteWalletTransaction}
              onOpenSettings={() => setActiveTab('settings')}
            />
          </Suspense>
        )}

        {activeTab === 'reports' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <BondpaperReport
              monthState={monthState}
              calc={calc}
              expenses={expenses}
              savings={savings}
              benefitsConfig={benefitsConfig}
              importantEvents={importantEvents}
              generatedBudgets={generatedBudgets}
              history={history}
              payrollScope={payrollScope}
              onChangeScope={setPayrollScope}
              onSelectMonthScope={(year, month, scope) => {
                handleChangeMonthYear(year, month);
                setPayrollScope(scope);
              }}
              employeeName={employeeFullName}
              employeeEmail={firebaseUser?.email || ''}
              onSaveSnapshot={handleSaveSnapshot}
              onDeleteHistory={handleDeleteHistory}
              onLoadHistoryMonth={(mKey) => {
                const [yStr, mStr] = mKey.split('-');
                handleChangeMonthYear(Number(yStr), Number(mStr));
                setActiveTab('expenses');
                showToast(`Loaded ${mKey} budget for editing`);
              }}
            />
          </Suspense>
        )}

        {activeTab === 'private_dashboard' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivateEmployeeDashboard
              monthState={privateMonthState}
              calc={privateCalc}
              expenses={privateExpenses}
              thirteenthRecord={privateThirteenth}
              benefitsProfile={privateBenefits}
              history={privateHistory}
              savings={savings}
              systemConfig={systemPrivateConfig}
              onNavigate={(t) => handleSelectNavTab(t)}
            />
          </Suspense>
        )}

        {activeTab === 'private_payroll' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivatePayrollWorkspace
              monthState={privateMonthState}
              calc={privateCalc}
              holidayEntries={privateHolidayEntries}
              expenses={privateExpenses}
              systemConfig={systemPrivateConfig}
              employeeEmail={firebaseUser?.email || ''}
              onChangeMonthYear={handleChangePrivateMonthYear}
              onUpdateState={setPrivateMonthState}
              onSaveSnapshot={handleSavePrivateSnapshot}
              onOpenHolidayPay={() => handleSelectNavTab('private_holidays')}
            />
          </Suspense>
        )}

        {activeTab === 'private_holidays' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivateHolidayPayManager
              monthState={privateMonthState}
              calc={privateCalc}
              holidayEntries={privateHolidayEntries}
              systemConfig={systemPrivateConfig}
              onUpdateHolidayEntries={setPrivateHolidayEntries}
            />
          </Suspense>
        )}

        {activeTab === 'private_13th' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivateThirteenthMonthPage
              record={privateThirteenth}
              employeeName={
                privateMonthState.employeeName ||
                memberAccount?.fullName ||
                employeeFullName
              }
              defaultMonthlyBasic={privateMonthState.monthlyBasicSalary}
              systemConfig={systemPrivateConfig}
              onChangeYear={(yr) => void handleChangeThirteenthYear(yr)}
              onUpdateRecord={setPrivateThirteenth}
            />
          </Suspense>
        )}

        {activeTab === 'private_benefits' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivateBenefitsTracker
              profile={privateBenefits}
              calc={privateCalc}
              estimatedThirteenthMonth={
                privateThirteenthSummary.estimatedThirteenthMonthPay
              }
              onUpdateProfile={setPrivateBenefits}
            />
          </Suspense>
        )}

        {activeTab === 'private_budget' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivateBudgetPlanner
              monthState={privateMonthState}
              calc={privateCalc}
              expenses={privateExpenses}
              thirteenthEstNet={
                privateThirteenthSummary.estimatedThirteenthMonthPay
              }
              savings={savings}
              onUpdateExpenses={setPrivateExpenses}
              onGenerateBudgetReport={handleGeneratePrivateBudgetReport}
              onOpenReports={() => handleSelectNavTab('private_reports')}
            />
          </Suspense>
        )}

        {activeTab === 'private_reports' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivateReportsPage
              monthState={privateMonthState}
              calc={privateCalc}
              expenses={privateExpenses}
              generatedBudgets={privateGeneratedBudgets}
              history={privateHistory}
              thirteenthRecord={privateThirteenth}
              thirteenthEstNet={
                privateThirteenthSummary.estimatedThirteenthMonthPay
              }
              savings={savings}
              employeeEmail={firebaseUser?.email || ''}
              onGenerateBudgetReport={handleGeneratePrivateBudgetReport}
              onSaveSnapshot={handleSavePrivateSnapshot}
              onOpenExpenses={() => handleSelectNavTab('private_budget')}
              onDeleteGeneratedBudget={(id) => {
                const uid = firebaseUser?.uid || 'anon';
                setPrivateGeneratedBudgets((prev) => {
                  const next = prev.filter((r) => r.id !== id);
                  saveLocalPrivateGeneratedBudgets(uid, next);
                  return next;
                });
                if (isApprovedSession && firebaseUser && isOnline) {
                  void deleteCloudPrivateGeneratedBudget(firebaseUser.uid, id);
                }
                showToast('Deleted budget report');
              }}
              onDeleteHistory={(id) => {
                const uid = firebaseUser?.uid || 'anon';
                setPrivateHistory((prev) => {
                  const next = prev.filter((r) => r.id !== id);
                  saveLocalPrivateHistory(uid, next);
                  return next;
                });
                if (isApprovedSession && firebaseUser && isOnline) {
                  void deleteCloudPrivateHistory(firebaseUser.uid, id);
                }
                showToast('Deleted payroll snapshot');
              }}
            />
          </Suspense>
        )}

        {activeTab === 'private_wallet' && effectiveSector === 'private' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PrivateWalletPanel
              monthState={privateMonthState}
              calc={privateCalc}
              expenses={privateExpenses}
              generatedBudgets={privateGeneratedBudgets}
              thirteenthEstNet={
                privateThirteenthSummary.estimatedThirteenthMonthPay
              }
              savings={savings}
              benefitsProfile={privateBenefits}
              transactions={walletTransactions}
              onAddTransaction={handleAddWalletTransaction}
              onDeleteTransaction={handleDeleteWalletTransaction}
              onUpdateBenefitsProfile={setPrivateBenefits}
              onUpdateSavings={setSavings}
              onOpenPayroll={() => handleSelectNavTab('private_payroll')}
            />
          </Suspense>
        )}

        {(activeTab === 'personal_dashboard' ||
          activeTab === 'personal_income' ||
          activeTab === 'personal_expenses' ||
          activeTab === 'personal_wallet' ||
          activeTab === 'personal_banks' ||
          activeTab === 'personal_reports') && (
          <Suspense fallback={<TabLoadingFallback />}>
            <PersonalMoneyManager
              subTab={
                (activeTab === 'personal_income'
                  ? 'income'
                  : activeTab === 'personal_expenses'
                  ? 'expenses'
                  : activeTab === 'personal_wallet'
                  ? 'wallet'
                  : activeTab === 'personal_banks'
                  ? 'banks'
                  : activeTab === 'personal_reports'
                  ? 'reports'
                  : 'overview') as PersonalSubTab
              }
              onChangeSubTab={(sub) => {
                const map: Record<PersonalSubTab, TabKey> = {
                  overview: 'personal_dashboard',
                  income: 'personal_income',
                  expenses: 'personal_expenses',
                  wallet: 'personal_wallet',
                  banks: 'personal_banks',
                  reports: 'personal_reports',
                };
                handleSelectNavTab(map[sub]);
              }}
              userName={memberAccount?.fullName || employeeFullName}
              transactions={personalTransactions}
              bankAccounts={personalBankAccounts}
              onSaveTransaction={handleSavePersonalTransaction}
              onDeleteTransaction={handleDeletePersonalTransaction}
              onSaveBankAccount={handleSavePersonalBankAccount}
              onDeleteBankAccount={handleDeletePersonalBankAccount}
              onRecordTransfer={handleRecordPersonalTransfer}
            />
          </Suspense>
        )}

        {activeTab === 'admin_sectors' && isPayrollAdmin && (
          <Suspense fallback={<TabLoadingFallback />}>
            <AdminSectorManagement
              currentUserUid={firebaseUser.uid}
              currentUserEmail={firebaseUser.email || ''}
              isSystemAdmin={isSystemAdmin}
              isPayrollAdmin={isPayrollAdmin}
              membersList={membersList}
              memberInvites={memberInvites}
              membersLoading={membersLoading}
              systemConfig={systemPrivateConfig}
              onRefreshMembers={refreshAdminDirectory}
              onApproveMember={handleApproveMember}
              onRejectMember={handleRejectMember}
              onUpdateMemberFull={handleUpdateMemberFull}
              onToggleAccountActive={handleToggleAccountActive}
              onDeleteMember={handleDeleteMember}
              onAddUserInvite={handleAddUserInviteFull}
              onDeleteMemberInvite={handleDeleteMemberInvite}
              onSaveSystemConfig={handleSaveSystemConfig}
              onOpenMemberExpenses={(uid) => {
                setAdminSelectedMemberUid(uid);
                setAdminSectorWorkspaceView('government');
                setActiveTab('admin_expenses');
              }}
            />
          </Suspense>
        )}

        {activeTab === 'admin_expenses' && isAdminUser && (
          <Suspense fallback={<TabLoadingFallback />}>
            <AdminMemberExpenses
              membersList={membersList}
              currentUserUid={firebaseUser.uid}
              initialMemberUid={adminSelectedMemberUid}
              onRefreshMembers={refreshAdminDirectory}
              onNotify={showToast}
              onEditedOwnMonthExpenses={(
                updatedMonthState,
                updatedExpenses,
                updatedBudgetRecord
              ) => {
                saveLocalMonth(updatedMonthState);
                saveLocalMonthExpenses(
                  updatedMonthState.monthKey,
                  updatedExpenses
                );
                if (updatedMonthState.monthKey === monthState.monthKey) {
                  lastMonthSyncHashRef.current =
                    JSON.stringify(updatedMonthState);
                  lastExpensesSyncHashRef.current =
                    JSON.stringify(updatedExpenses);
                  setMonthState(updatedMonthState);
                  setExpenses(updatedExpenses);
                }
                setSavedMonths((prev) => {
                  const others = prev.filter(
                    (m) => m.monthKey !== updatedMonthState.monthKey
                  );
                  return [updatedMonthState, ...others].sort((a, b) =>
                    a.monthKey.localeCompare(b.monthKey)
                  );
                });
                setGeneratedBudgets((prev) => [
                  updatedBudgetRecord,
                  ...prev.filter((b) => b.id !== updatedBudgetRecord.id),
                ]);
              }}
            />
          </Suspense>
        )}

        {activeTab === 'about' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <AboutGuidePanel
              section={aboutSection}
              onChangeSection={setAboutSection}
              activeSector={effectiveSector}
              isAdminUser={isPayrollAdmin}
              onNavigateTab={(tab) => {
                if (isPayrollAdmin) {
                  if (tab.startsWith('private_') && effectiveSector !== 'private') {
                    setAdminSectorWorkspaceView('private');
                  } else if (
                    ['dashboard', 'calendar', 'expenses', 'savings', 'wallet', 'reports'].includes(tab) &&
                    effectiveSector !== 'government'
                  ) {
                    setAdminSectorWorkspaceView('government');
                  } else if (tab.startsWith('personal_') && effectiveSector !== 'personal' && effectiveSector !== 'government' && effectiveSector !== 'private') {
                    setAdminSectorWorkspaceView('personal');
                  }
                }
                handleSelectNavTab(tab);
              }}
            />
          </Suspense>
        )}

        {activeTab === 'settings' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <SettingsPanel
              savings={savings}
              benefitsConfig={benefitsConfig}
              importantEvents={importantEvents}
              activeMonthKey={monthState.monthKey}
              generatedBudgets={generatedBudgets}
              savedMonths={savedMonths}
              expensesCount={expenses.length}
              historyCount={history.length}
              currentUserEmail={firebaseUser?.email || ''}
              currentMember={memberAccount}
              isAdminUser={isAdminUser}
              cloudSyncing={cloudSyncing}
              lastCloudSyncIso={lastCloudSyncIso}
              membersList={membersList}
              memberInvites={memberInvites}
              membersLoading={membersLoading}
              onSyncNow={async () => {
                if (!firebaseUser || !memberAccount) return;
                await hydrateCloudWorkspace(firebaseUser, memberAccount, true);
                if (isAdminUser) {
                  await refreshAdminDirectory();
                }
              }}
              onSwitchAccount={handleSwitchAccount}
              onSignOut={handleSignOut}
              onRefreshMembers={refreshAdminDirectory}
              onApproveMember={handleApproveMember}
              onRejectMember={handleRejectMember}
              onUpdateMemberInfo={handleUpdateMemberInfo}
              onDeleteMember={handleDeleteMember}
              onAddMemberInvite={handleAddMemberInvite}
              onDeleteMemberInvite={handleDeleteMemberInvite}
              onUpdateSavings={setSavings}
              onUpdateBenefits={setBenefitsConfig}
              onAddEvent={(ev) => {
                setImportantEvents((prev) =>
                  [ev, ...prev].sort((a, b) => a.date.localeCompare(b.date))
                );
                if (isApprovedSession && firebaseUser && isOnline) {
                  void saveCloudImportantEvent(firebaseUser.uid, ev).catch((err) =>
                    console.error('Cloud event save error:', err)
                  );
                }
                showToast(`Added ${ev.type} event "${ev.title}" on ${ev.date}`);
              }}
              onDeleteEvent={(id) => {
                setImportantEvents((prev) => prev.filter((e) => e.id !== id));
                if (isApprovedSession && firebaseUser && isOnline) {
                  void deleteCloudImportantEvent(firebaseUser.uid, id).catch(
                    (err) => console.error('Cloud event delete error:', err)
                  );
                }
                showToast('Removed important event');
              }}
              onLoadGeneratedBudget={(mKey, scope) => {
                const [yStr, mStr] = mKey.split('-');
                handleChangeMonthYear(Number(yStr), Number(mStr));
                setPayrollScope(scope);
                setActiveTab('expenses');
                showToast(`Opened ${mKey} generated budget`);
              }}
              onDeleteGeneratedBudget={handleDeleteGeneratedBudget}
              onLoadSavedMonth={(mKey) => {
                const [yStr, mStr] = mKey.split('-');
                handleChangeMonthYear(Number(yStr), Number(mStr));
                setActiveTab('calendar');
                showToast(`Loaded ${mKey} calendar`);
              }}
              onDeleteSavedMonth={handleDeleteSavedMonth}
              onDeleteAllData={handleDeleteAllData}
              onOpenMemberExpenses={(uid) => {
                setAdminSelectedMemberUid(uid);
                setActiveTab('admin_expenses');
              }}
            />
          </Suspense>
        )}
      </main>

      {isDashboardReceiptOpen && (
        <Suspense fallback={null}>
          <ReceiptModal
            isOpen={isDashboardReceiptOpen}
            onClose={() => setIsDashboardReceiptOpen(false)}
            monthState={monthState}
            calc={calc}
            savings={savings}
            payrollScope={payrollScope}
            employeeName={employeeFullName}
            generatedBudgets={generatedBudgets}
            expenses={expenses}
            benefitsConfig={benefitsConfig}
            importantEvents={importantEvents}
            onChangeScope={setPayrollScope}
          />
        </Suspense>
      )}

      {/* Footer Notes */}
      <footer className="no-print mt-auto border-t border-sky-100 bg-white/85 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-xs text-slate-600">
          <div className="space-y-1 max-w-2xl">
            <p className="font-semibold text-slate-900">
              © {new Date().getFullYear()} SweldoFlow · Developed by Mark Brian Angco
            </p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Public/Government, Private Company &amp; Personal Money Manager (Non-Employee / Stamby Mode) payroll, attendance, DOLE holiday, 13th Month Pay, expense &amp; savings planner. All personal and financial records remain strictly user-isolated under Republic Act No. 10173 principles and are not connected to official Landbank, BPI, BDO, Metrobank, UnionBank, PNB, GCash, Maya, DOLE, BIR, SSS, PhilHealth, or Pag-IBIG systems.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium shrink-0">
            <button
              type="button"
              onClick={() => handleOpenAboutSection('overview')}
              className="text-slate-600 hover:text-sky-700 hover:underline transition-colors whitespace-nowrap"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => handleOpenAboutSection('private_company')}
              className="text-slate-600 hover:text-indigo-700 hover:underline transition-colors whitespace-nowrap"
            >
              Private Company
            </button>
            <button
              type="button"
              onClick={() => handleOpenAboutSection('guide')}
              className="text-slate-600 hover:text-sky-700 hover:underline transition-colors whitespace-nowrap"
            >
              User Guide
            </button>
            <button
              type="button"
              onClick={() => handleOpenAboutSection('terms')}
              className="text-slate-600 hover:text-sky-700 hover:underline transition-colors whitespace-nowrap"
            >
              Terms & Agreement
            </button>
            <button
              type="button"
              onClick={() => handleOpenAboutSection('privacy')}
              className="text-slate-600 hover:text-sky-700 hover:underline transition-colors whitespace-nowrap"
            >
              Privacy Act (RA 10173)
            </button>
            <button
              type="button"
              onClick={() => handleSelectNavTab('settings')}
              className="text-slate-600 hover:text-sky-700 hover:underline transition-colors whitespace-nowrap"
            >
              Settings
            </button>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
      </div>
    </div>
  );
}
