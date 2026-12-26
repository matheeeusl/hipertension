"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageState } from "@/components/shared/PageState";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  /** Shown while sign-in is checked, and in the published page before any script runs. */
  placeholder: ReactNode;
  /** What someone who isn't signed in sees. Without it, they go to the sign-in page. */
  guest?: ReactNode;
  children: ReactNode;
}

/** Shows a page only once it is known who is there. Every page that depends on that goes inside one. */
export const SignInGate = ({ placeholder, guest, children }: Props) => {
  const { status, connectionError, retry } = useAuth();
  const router = useRouter();
  const mustSignIn = status === "signedOut" && !guest;

  useEffect(() => {
    if (mustSignIn) router.replace("/");
  }, [mustSignIn, router]);

  if (status === "signedIn") return children;
  if (status === "signedOut" && guest) return guest;
  return (
    <PageState loading failed={connectionError} retry={retry} placeholder={placeholder}>
      {null}
    </PageState>
  );
};
