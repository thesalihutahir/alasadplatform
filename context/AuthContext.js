"use client";

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { adminPost, setReauthHandler, setSecondStepHandler, saveDeviceToken, usersAction } from "@/lib/adminApi";
import SecondStepDialog from "@/components/admin/SecondStepDialog";
import { can as canDo, isSuper as isSuperUser } from "@/lib/permissions";
import { Lock, Loader2, X } from "lucide-react";
import Overlay from "@/components/admin/Overlay";

const AuthContext = createContext({});
export const useAuth = () => useContext(AuthContext);

const FRESH_LOGIN_KEY = "aef_fresh_login";

// Friendly messages for server-side refusals.
const REASONS = {
  not_admin: "This account has not been given administrator access.",
  account_suspended: "Your administrator access has been suspended. Please contact a Super Admin.",
  account_revoked: "Your administrator access has been withdrawn.",
  account_invited: "Your invitation is not active yet.",
  bad_role: "This account has no valid administrator role.",
};

export const AuthContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [reauth, setReauth] = useState(null); // { resolve }
  const [secondStep, setSecondStep] = useState(null); // { resolve }
  const pendingStep = useRef(null);
  // Several requests can be refused at once: they all wait for the same code screen.
  const askSecondStep = useCallback(() => {
    if (!pendingStep.current) {
      pendingStep.current = new Promise((resolve) => setSecondStep({ resolve }))
        .finally(() => { pendingStep.current = null; });
    }
    return pendingStep.current;
  }, []);
  const router = useRouter();
  const profileUnsub = useRef(null);

  const clearLive = () => { if (profileUnsub.current) { profileUnsub.current(); profileUnsub.current = null; } };

  // Watches this admin's own record so suspension / removal / role changes apply immediately.
  const watchProfile = useCallback((uid) => {
    clearLive();
    profileUnsub.current = onSnapshot(doc(db, "users", uid), (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      if (d.isPrimary !== true && (d.status === "suspended" || d.status === "revoked")) {
        setAuthError(REASONS[`account_${d.status}`]);
        signOut(auth);
        return;
      }
      setUser((prev) => prev && {
        ...prev,
        displayName: d.displayName || prev.displayName,
        photoURL: d.photoURL || prev.photoURL,
        role: prev.isPrimary ? prev.role : (d.role === "super_admin" ? "super_admin" : "admin"),
      });
    }, () => { /* rules may deny briefly during sign-out */ });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      clearLive();
      if (!fbUser) { setUser(null); setLoading(false); return; }
      try {
        const fresh = typeof window !== "undefined" && window.sessionStorage.getItem(FRESH_LOGIN_KEY) === "1";
        if (fresh) window.sessionStorage.removeItem(FRESH_LOGIN_KEY);
        const res = await adminPost("/api/admin/session", { event: fresh ? "login" : "resume" });
        // Two-step sign-in (Super Admins, when on): the emailed code before the dashboard opens.
        if (res.secondStep === "needed" && !(await askSecondStep())) {
          setUser(null); setLoading(false); await signOut(auth); return;
        }
        setUser({ ...res.user, displayName: res.user.displayName || fbUser.displayName || "Admin",
          photoURL: res.user.photoURL || fbUser.photoURL || null });
        setAuthError("");
        watchProfile(fbUser.uid);
      } catch (err) {
        // Not an administrator (or suspended): make sure nothing stays signed in.
        setAuthError(REASONS[err.code] || err.message || "Access denied.");
        setUser(null);
        await signOut(auth);
      }
      setLoading(false);
    });
    return () => { unsubscribe(); clearLive(); };
  }, [watchProfile, askSecondStep]);

  // Re-authentication prompt for sensitive actions.
  useEffect(() => {
    setReauthHandler(() => new Promise((resolve) => setReauth({ resolve })));
    // A request refused for two-step sign-in: ask for the code; "Sign out" signs out.
    setSecondStepHandler(async () => {
      const ok = await askSecondStep();
      if (!ok) await signOut(auth);
      return ok;
    });
    return () => { setReauthHandler(null); setSecondStepHandler(null); };
  }, [askSecondStep]);

  const login = async (email, password) => {
    setAuthError("");
    if (typeof window !== "undefined") window.sessionStorage.setItem(FRESH_LOGIN_KEY, "1");
    const cred = await signInWithEmailAndPassword(auth, email, password);
    // onAuthStateChanged verifies the account on the server; wait for the outcome.
    await new Promise((r) => setTimeout(r, 0));
    return cred;
  };

  const logout = async () => {
    try { await adminPost("/api/admin/session", { event: "logout" }); } catch { /* best effort */ }
    saveDeviceToken(""); // two-step sign-in asks again next time
    clearLive();
    await signOut(auth);
    setUser(null);
    router.push("/admin/login");
  };

  const updateUserProfile = async (data) => {
    if (!auth.currentUser) return;
    await updateProfile(auth.currentUser, { displayName: data.displayName, photoURL: data.photoURL });
    await usersAction({ action: "updateProfile", displayName: data.displayName, photoURL: data.photoURL });
    setUser((prev) => prev && { ...prev, displayName: data.displayName, photoURL: data.photoURL });
  };

  const value = {
    user, loading, authError, login, logout, updateUserProfile,
    can: (cap) => canDo(user, cap),
    isSuper: isSuperUser(user),
    isPrimary: !!user?.isPrimary,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {reauth && (
        <ReauthDialog
          email={user?.email}
          onDone={(ok) => { reauth.resolve(ok); setReauth(null); }}
        />
      )}
      {secondStep && <SecondStepDialog onDone={(ok) => { secondStep.resolve(ok); setSecondStep(null); }} />}
    </AuthContext.Provider>
  );
};

function ReauthDialog({ email, onDone }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password));
      await auth.currentUser.getIdToken(true); // refresh so the server sees the new sign-in time
      onDone(true);
    } catch (err) {
      setError(err.code === "auth/too-many-requests" ? "Too many attempts. Try again later." : "That password is not correct.");
    } finally { setBusy(false); }
  };

  return (
    <Overlay zIndex={1000} label="Confirm your password" onClose={() => onDone(false)} closeOnBackdrop={false}>
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d17600]/10 text-[#d17600]"><Lock className="h-5 w-5" /></span>
            <h2 id="reauth-title" className="font-agency text-2xl text-[#432e16]">Confirm it&apos;s you</h2>
          </div>
          <button type="button" onClick={() => onDone(false)} aria-label="Cancel" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>
        <p className="mb-4 text-sm text-gray-600">For your security, enter your password to continue with this sensitive action.</p>
        <label htmlFor="reauth-password" className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#432e16]">Password</label>
        <input id="reauth-password" type="password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 p-3 focus:outline-none focus:ring-2 focus:ring-[#d17600]/50" />
        {error && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{error}</p>}
        <div className="mt-5 flex gap-3">
          <button type="button" onClick={() => onDone(false)} className="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-bold text-gray-600 hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={busy || !password} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#432e16] py-2.5 text-sm font-bold text-white hover:bg-[#d17600] disabled:opacity-50">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirm
          </button>
        </div>
      </form>
    </Overlay>
  );
}
