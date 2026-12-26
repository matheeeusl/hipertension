"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { User } from "@supabase/supabase-js";
import {
  onConnectionTrouble,
  retryConnection,
  SIGN_IN_CHECK_LIMIT,
  signOutWithinLimit,
} from "@/utils/connection";
import supabase from "@/utils/supabaseClientBrowser";

/** Tells the app's other tabs that the person chose to sign out, which the client's own message leaves open. */
const SIGN_OUT_CHANNEL = "signed-out-by-choice";

interface AuthContextType {
  user: User | null;
  /** "unknown" until the check has an answer, which a bad connection can delay for as long as it lasts. */
  status: "unknown" | "signedIn" | "signedOut";
  /** The person was signed in here and didn't choose to sign out: the server ended the session. */
  wasCutOff: boolean;
  /**
   * The server can't be reached to check or renew the sign-in. Says nothing about
   * whether the person is signed in: with an "unknown" status, don't send them to
   * the sign-in page.
   */
  connectionError: boolean;
  /** Tries to connect again now. An answer that arrives by itself is also used. */
  retry: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  /**
   * Signs out on this device even if the server can't be reached. Rejects if the
   * person is still signed in after a time limit.
   */
  signOut: () => Promise<void>;
}

const notMounted = async () => {
  throw new Error("AuthProvider not mounted");
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  status: "unknown",
  wasCutOff: false,
  connectionError: false,
  retry: () => {},
  signIn: notMounted,
  signUp: notMounted,
  signOut: notMounted,
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  /** Undefined until it is known who is signed in, if anyone. */
  const [user, setUser] = useState<User | null>();
  const [trouble, setTrouble] = useState(false);
  const [wasCutOff, setWasCutOff] = useState(false);
  /** While the person is signing out here. */
  const isLeaving = useRef(false);
  const isKnown = user !== undefined;

  const check = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      // If something was heard meanwhile, that is newer.
      setUser((current) => (current === undefined ? (data.session?.user ?? null) : current));
      setTrouble(false);
    } catch (error) {
      console.error("Could not check who is signed in:", error);
      setTrouble(true);
    }
  }, []);

  useEffect(() => {
    const otherTabs = new BroadcastChannel(SIGN_OUT_CHANNEL);
    otherTabs.onmessage = () => setWasCutOff(false);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Without a session, the first event means either signed out or couldn't check.
      // `check` can tell them apart.
      if (event === "INITIAL_SESSION" && !session) return;
      if (event === "SIGNED_OUT" && isLeaving.current) otherTabs.postMessage(null);
      setWasCutOff(event === "SIGNED_OUT" && !isLeaving.current);
      setUser(session?.user ?? null);
      setTrouble(false);
    });
    const stopListening = onConnectionTrouble(() => setTrouble(true));
    check();

    return () => {
      subscription.unsubscribe();
      stopListening();
      otherTabs.close();
    };
  }, [check]);

  const isWaiting = !isKnown && !trouble;
  useEffect(() => {
    if (!isWaiting) return;
    const limit = setTimeout(() => setTrouble(true), SIGN_IN_CHECK_LIMIT);
    return () => clearTimeout(limit);
  }, [isWaiting]);

  const retry = useCallback(() => {
    setTrouble(false);
    retryConnection();
    check();
  }, [check]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: process.env.NEXT_PUBLIC_SITE_URL,
      },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    await signOutWithinLimit(async () => {
      isLeaving.current = true;
      try {
        const { error } = await supabase.auth.signOut();
        if (!error) return;
        // It also reports a session that couldn't be renewed, which is gone from this device.
        const { data } = await supabase.auth.getSession();
        if (data.session) throw error;
      } finally {
        isLeaving.current = false;
      }
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        status: !isKnown ? "unknown" : user ? "signedIn" : "signedOut",
        wasCutOff,
        // Nothing needs the server while signed out.
        connectionError: trouble && user !== null,
        retry,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
