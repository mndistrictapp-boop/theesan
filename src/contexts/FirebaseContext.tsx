import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errorHandler';
import type {
  AuditLog,
  Beneficiary,
  EquipmentTransaction,
  EquipmentType,
  GNDivision,
  SystemSettings,
  UserProfile,
} from '../types';

const BOOTSTRAPPED_ADMIN_EMAIL = 'kumaratheesan@gmail.com';

const DEFAULT_SETTINGS: SystemSettings = {
  officeNameEn: 'Divisional Secretariat, Manthai West — Social Services Division',
  officeNameTa: 'பிரதேச செயலகம், மாந்தை மேற்கு — சமூக சேவைகள் பிரிவு',
  districtEn: 'Mannar District, Sri Lanka',
  districtTa: 'மன்னார் மாவட்டம், இலங்கை',
  longPendingDaysThreshold: 60,
  serialPrefix: 'SS',
  nextSerialNumber: 1,
  updatedBy: '',
};

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  profileLoading: boolean;
  isAdmin: boolean;
  isActiveStaff: boolean;
  gnDivisions: GNDivision[];
  equipmentTypes: EquipmentType[];
  beneficiaries: Beneficiary[];
  transactions: EquipmentTransaction[];
  settings: SystemSettings;
  usersList: UserProfile[];
  auditLogs: AuditLog[];
  dataLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const [gnDivisions, setGnDivisions] = useState<GNDivision[]>([]);
  const [equipmentTypes, setEquipmentTypes] = useState<EquipmentType[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [transactions, setTransactions] = useState<EquipmentTransaction[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const snap = await getDoc(userRef);
        const isBootstrap =
          firebaseUser.emailVerified &&
          firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

        if (!snap.exists()) {
          const initialRole = isBootstrap ? 'admin' : 'officer';
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || firebaseUser.email || 'Staff Officer',
            role: initialRole,
            designation: isBootstrap ? 'System Administrator' : 'Social Services Officer',
            division: 'Social Services Division',
            active: true,
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserProfile(newProfile);
        } else {
          const existing = snap.data() as UserProfile;
          setUserProfile(existing);
        }
      } catch (err) {
        console.error('Failed to load/provision user profile:', err);
      } finally {
        setProfileLoading(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const isBootstrappedAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );
  const isAdmin = Boolean(
    isBootstrappedAdmin || (userProfile?.active && userProfile?.role === 'admin')
  );
  const isActiveStaff = Boolean(
    isBootstrappedAdmin ||
      (userProfile?.active && (userProfile?.role === 'admin' || userProfile?.role === 'officer'))
  );

  // Attach core Firestore listeners ONLY when authenticated and active staff
  useEffect(() => {
    if (!authReady || !user || !isActiveStaff) {
      setGnDivisions([]);
      setEquipmentTypes([]);
      setBeneficiaries([]);
      setTransactions([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let initialLoadsRemaining = 4;
    const markLoaded = () => {
      initialLoadsRemaining = Math.max(0, initialLoadsRemaining - 1);
      if (initialLoadsRemaining === 0) setDataLoading(false);
    };

    const unsubDivs = onSnapshot(
      query(collection(db, 'gnDivisions'), orderBy('nameEn', 'asc'), limit(500)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GNDivision, 'id'>),
        }));
        list.sort((a, b) => {
          const codeA = a.code || '';
          const codeB = b.code || '';
          if (codeA && codeB) {
            return codeA.localeCompare(codeB, undefined, { numeric: true });
          }
          if (codeA) return -1;
          if (codeB) return 1;
          return a.nameEn.localeCompare(b.nameEn);
        });
        setGnDivisions(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gnDivisions')
    );

    const unsubEq = onSnapshot(
      query(collection(db, 'equipmentTypes'), orderBy('nameEn', 'asc'), limit(500)),
      (snap) => {
        setEquipmentTypes(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EquipmentType, 'id'>) }))
        );
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'equipmentTypes')
    );

    const unsubBen = onSnapshot(
      query(collection(db, 'beneficiaries'), orderBy('serialNumber', 'desc'), limit(1000)),
      (snap) => {
        setBeneficiaries(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Beneficiary, 'id'>) }))
        );
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'beneficiaries')
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'equipmentTransactions'), orderBy('createdAt', 'desc'), limit(500)),
      (snap) => {
        setTransactions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EquipmentTransaction, 'id'>) }))
        );
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'equipmentTransactions')
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'office'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as SystemSettings);
        } else {
          setSettings(DEFAULT_SETTINGS);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/office')
    );

    return () => {
      unsubDivs();
      unsubEq();
      unsubBen();
      unsubTx();
      unsubSettings();
    };
  }, [authReady, user?.uid, isActiveStaff]);

  // Admin-only listeners (User Management & Audit Logs)
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setUsersList([]);
      setAuditLogs([]);
      return;
    }

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), orderBy('displayName', 'asc'), limit(200)),
      (snap) => {
        setUsersList(snap.docs.map((d) => d.data() as UserProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubAudit = onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setAuditLogs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );

    return () => {
      unsubUsers();
      unsubAudit();
    };
  }, [authReady, user?.uid, isAdmin]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        userProfile,
        profileLoading,
        isAdmin,
        isActiveStaff,
        gnDivisions,
        equipmentTypes,
        beneficiaries,
        transactions,
        settings,
        usersList,
        auditLogs,
        dataLoading,
        signInWithGoogle,
        logout,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebase must be used inside FirebaseProvider');
  return ctx;
}
