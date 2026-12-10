import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  PersonalAccountTarget,
  PersonalBankAccount,
  PersonalBankAccountType,
  PersonalMoneyTransaction,
  PersonalTransactionKind,
} from '../types/payroll';
import { getTodayDateKey, roundPeso } from './personalMoneyEngine';
import { sanitizeId } from './storageSync';

const PERSONAL_PREFIX = 'sweldoflow_personal_v1';

function prefixFor(uid: string | null): string {
  const safe = uid ? uid.replace(/[^a-zA-Z0-9_\-]/g, '_') : 'anon';
  return `${PERSONAL_PREFIX}_u_${safe}`;
}

function clampNonNeg(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return roundPeso(Math.min(10000000, num));
}

function clampPositive(val: unknown, fallback = 1): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return roundPeso(Math.min(10000000, num));
}

function sanitizeDateKey(raw: unknown): string {
  const str = String(raw || '').trim();
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(str) ? str : getTodayDateKey();
}

function sanitizeKind(raw: unknown): PersonalTransactionKind {
  if (
    raw === 'income' ||
    raw === 'expense' ||
    raw === 'wallet_add' ||
    raw === 'wallet_withdraw' ||
    raw === 'transfer'
  ) {
    return raw;
  }
  return 'expense';
}

function sanitizeAccountTarget(raw: unknown): PersonalAccountTarget {
  if (
    raw === 'external' ||
    raw === 'wallet' ||
    raw === 'savings' ||
    raw === 'emergency' ||
    raw === 'bank'
  ) {
    return raw;
  }
  return 'wallet';
}

function sanitizeBankType(raw: unknown): PersonalBankAccountType {
  if (
    raw === 'Savings' ||
    raw === 'Checking' ||
    raw === 'E-Wallet' ||
    raw === 'Debit / Cash Card' ||
    raw === 'Other'
  ) {
    return raw;
  }
  return 'Savings';
}

export function sanitizeLast4Digits(raw: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(-4);
  return digits.length === 4 ? digits : '';
}

function sanitizeTx(raw: PersonalMoneyTransaction): PersonalMoneyTransaction {
  return {
    id: sanitizeId(raw.id, `ptx_${Date.now()}`),
    kind: sanitizeKind(raw.kind),
    category: (raw.category || 'Other').trim().slice(0, 60) || 'Other',
    fromAccount: sanitizeAccountTarget(raw.fromAccount),
    toAccount: sanitizeAccountTarget(raw.toAccount),
    bankAccountId: raw.bankAccountId ? sanitizeId(raw.bankAccountId, '') : '',
    bankAccountLabel: (raw.bankAccountLabel || '').trim().slice(0, 80),
    amount: clampPositive(raw.amount, 0.01),
    date: sanitizeDateKey(raw.date),
    notes: (raw.notes || '').trim().slice(0, 240),
    createdAtIso:
      (raw.createdAtIso || '').trim().slice(0, 64) || new Date().toISOString(),
  };
}

function sanitizeBankAccount(raw: PersonalBankAccount): PersonalBankAccount {
  const nowIso = new Date().toISOString();
  return {
    id: sanitizeId(raw.id, `pbank_${Date.now()}`),
    bankName: (raw.bankName || 'Other').trim().slice(0, 60) || 'Other',
    nickname: (raw.nickname || 'Personal Account').trim().slice(0, 60) || 'Personal Account',
    accountType: sanitizeBankType(raw.accountType),
    last4: sanitizeLast4Digits(raw.last4),
    balance: clampNonNeg(raw.balance, 0),
    createdAtIso: (raw.createdAtIso || '').trim().slice(0, 64) || nowIso,
    updatedAtIso: (raw.updatedAtIso || '').trim().slice(0, 64) || nowIso,
  };
}

// --- Local Storage Helpers (UID Scoped, Completely Isolated from Payroll) ---
export function loadLocalPersonalTransactions(
  uid: string
): PersonalMoneyTransaction[] {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_txns`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(sanitizeTx) : [];
  } catch {
    return [];
  }
}

export function saveLocalPersonalTransactions(
  uid: string,
  txns: PersonalMoneyTransaction[]
): void {
  try {
    localStorage.setItem(
      `${prefixFor(uid)}_txns`,
      JSON.stringify(txns.slice(0, 500))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalPersonalBankAccounts(
  uid: string
): PersonalBankAccount[] {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_banks`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(sanitizeBankAccount) : [];
  } catch {
    return [];
  }
}

export function saveLocalPersonalBankAccounts(
  uid: string,
  accounts: PersonalBankAccount[]
): void {
  try {
    localStorage.setItem(
      `${prefixFor(uid)}_banks`,
      JSON.stringify(accounts.slice(0, 50))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clearLocalPersonalMoneyData(uid: string): void {
  try {
    localStorage.removeItem(`${prefixFor(uid)}_txns`);
    localStorage.removeItem(`${prefixFor(uid)}_banks`);
  } catch {
    // ignore
  }
}

// --- Cloud Firestore Helpers (Strict Owner-Only Isolation) ---
export async function fetchAllCloudPersonalTransactions(
  userId: string
): Promise<PersonalMoneyTransaction[]> {
  const path = `users/${userId}/personalTransactions`;
  try {
    const q = query(
      collection(db, 'users', userId, 'personalTransactions'),
      orderBy('date', 'desc'),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      sanitizeTx({
        id: String(d.data().id || d.id),
        kind: d.data().kind,
        category: String(d.data().category || 'Other'),
        fromAccount: d.data().fromAccount,
        toAccount: d.data().toAccount,
        bankAccountId: String(d.data().bankAccountId || ''),
        bankAccountLabel: String(d.data().bankAccountLabel || ''),
        amount: Number(d.data().amount ?? 0),
        date: String(d.data().date || getTodayDateKey()),
        notes: String(d.data().notes || ''),
        createdAtIso: String(
          d.data().createdAtIso ||
            d.data().createdAt?.toDate?.()?.toISOString?.() ||
            new Date().toISOString()
        ),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudPersonalTransaction(
  userId: string,
  tx: PersonalMoneyTransaction
): Promise<void> {
  const clean = sanitizeTx(tx);
  const path = `users/${userId}/personalTransactions/${clean.id}`;
  const ref = doc(db, 'users', userId, 'personalTransactions', clean.id);
  try {
    const existing = await getDoc(ref);
    const payload = {
      id: clean.id,
      userId,
      kind: clean.kind,
      category: clean.category,
      fromAccount: clean.fromAccount,
      toAccount: clean.toAccount,
      bankAccountId: clean.bankAccountId,
      bankAccountLabel: clean.bankAccountLabel,
      amount: clean.amount,
      date: clean.date,
      notes: clean.notes,
      createdAtIso: clean.createdAtIso,
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudPersonalTransaction(
  userId: string,
  txId: string
): Promise<void> {
  const safeId = sanitizeId(txId);
  const path = `users/${userId}/personalTransactions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'personalTransactions', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllCloudPersonalBankAccounts(
  userId: string
): Promise<PersonalBankAccount[]> {
  const path = `users/${userId}/personalBankAccounts`;
  try {
    const q = query(
      collection(db, 'users', userId, 'personalBankAccounts'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      sanitizeBankAccount({
        id: String(d.data().id || d.id),
        bankName: String(d.data().bankName || 'Other'),
        nickname: String(d.data().nickname || 'Account'),
        accountType: d.data().accountType,
        last4: String(d.data().last4 || ''),
        balance: Number(d.data().balance ?? 0),
        createdAtIso: String(
          d.data().createdAtIso || new Date().toISOString()
        ),
        updatedAtIso: String(
          d.data().updatedAtIso || new Date().toISOString()
        ),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudPersonalBankAccount(
  userId: string,
  account: PersonalBankAccount
): Promise<void> {
  const clean = sanitizeBankAccount(account);
  const path = `users/${userId}/personalBankAccounts/${clean.id}`;
  const ref = doc(db, 'users', userId, 'personalBankAccounts', clean.id);
  try {
    const existing = await getDoc(ref);
    const payload = {
      id: clean.id,
      userId,
      bankName: clean.bankName,
      nickname: clean.nickname,
      accountType: clean.accountType,
      last4: clean.last4,
      balance: clean.balance,
      createdAtIso: clean.createdAtIso,
      updatedAtIso: clean.updatedAtIso,
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudPersonalBankAccount(
  userId: string,
  accountId: string
): Promise<void> {
  const safeId = sanitizeId(accountId);
  const path = `users/${userId}/personalBankAccounts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'personalBankAccounts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllCloudPersonalMoneyData(
  userId: string
): Promise<void> {
  const txCol = collection(db, 'users', userId, 'personalTransactions');
  const bankCol = collection(db, 'users', userId, 'personalBankAccounts');
  try {
    const [txSnap, bankSnap] = await Promise.all([
      getDocs(query(txCol, limit(500))),
      getDocs(query(bankCol, limit(50))),
    ]);
    const batch = writeBatch(db);
    txSnap.docs.forEach((d) => batch.delete(d.ref));
    bankSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `users/${userId}/personalTransactions`
    );
  }
}
