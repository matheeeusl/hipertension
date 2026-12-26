"use client";

import { useState, useEffect } from "react";
import { useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Link from "next/link";
import { isAuthError, isAuthRetryableFetchError } from "@supabase/supabase-js";
import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLocale } from "@/contexts/LocaleContext";
import { LanguageChoice } from "@/components/shared/LanguageChoice";
import type { Translations } from "@/locales/en";

type Problem = keyof Translations["auth"]["problems"];

const problemByCode: Record<string, Problem> = {
  invalid_credentials: "credentials",
  email_not_confirmed: "notConfirmed",
  user_already_exists: "emailTaken",
  email_exists: "emailTaken",
  over_request_rate_limit: "tooManyAttempts",
  over_email_send_rate_limit: "tooManyAttempts",
};

const problemOf = (error: unknown): Problem => {
  if (isAuthRetryableFetchError(error)) return "connection";
  return (isAuthError(error) && error.code && problemByCode[error.code]) || "other";
};

export const LoginForm = () => {
  const [isSignUp, setIsSignUp] = useState(false);
  const { signIn, signUp } = useAuth();
  const { t } = useLocale();
  const [problem, setProblem] = useState<Problem>();

  const AuthSchema = z.object({
    email: z.string().email(t.auth.emailInvalid),
    password: z.string().min(6, t.auth.passwordMin),
  });

  type AuthFormData = z.infer<typeof AuthSchema>;

  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormData>({
    resolver: zodResolver(AuthSchema),
  });

  useEffect(() => {
    const fieldsWithErrors = Object.keys(errors) as Array<keyof AuthFormData>;
    if (fieldsWithErrors.length) trigger(fieldsWithErrors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  const onSubmit: SubmitHandler<AuthFormData> = async ({ email, password }) => {
    setProblem(undefined);
    try {
      if (isSignUp) {
        await signUp(email, password);
        toast.success(t.auth.accountCreated);
      } else {
        // The Overview takes this form's place as soon as the person is signed in.
        await signIn(email, password);
      }
    } catch (error: unknown) {
      console.error("Could not sign in or create an account:", error);
      setProblem(problemOf(error));
    }
  };

  return (
    <div className="flex justify-center py-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-semibold">
              {isSignUp ? t.auth.createAccount : t.auth.signIn}
            </h1>
            <LanguageChoice />
          </div>
          <p className="text-sm text-muted-foreground">
            {isSignUp ? t.auth.startTracking : t.auth.welcomeBack}
          </p>
        </CardHeader>
        <CardContent>
          {/* The app's own messages, in the chosen language, instead of the browser's. */}
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div>
              <Label htmlFor="email">{t.auth.email}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder={t.auth.emailPlaceholder}
                aria-invalid={errors.email !== undefined}
                aria-describedby={errors.email && "email-problem"}
                {...register("email")}
              />
              {errors.email && (
                <p id="email-problem" className="mt-1 text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div>
              <Label htmlFor="password">{t.auth.password}</Label>
              <Input
                id="password"
                type="password"
                autoComplete={isSignUp ? "new-password" : "current-password"}
                placeholder="••••••••"
                aria-invalid={errors.password !== undefined}
                aria-describedby={errors.password && "password-problem"}
                {...register("password")}
              />
              {errors.password && (
                <p id="password-problem" className="mt-1 text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>
            <CardFooter className="p-0 flex flex-col gap-3">
              {problem && (
                <p role="alert" className="w-full text-sm text-destructive">
                  {t.auth.problems[problem]}
                </p>
              )}
              <Button type="submit" className="w-full disabled:opacity-80" disabled={isSubmitting}>
                {isSubmitting
                  ? isSignUp
                    ? t.auth.creatingAccount
                    : t.auth.signingIn
                  : problem === "connection"
                  ? t.pageState.tryAgain
                  : isSignUp
                  ? t.auth.createAccount
                  : t.auth.signIn}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setProblem(undefined);
                }}
                className="text-sm text-muted-foreground hover:text-foreground underline"
              >
                {isSignUp ? t.auth.alreadyHaveAccount : t.auth.dontHaveAccount}
              </button>
              <Link
                href="/pressure"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {t.auth.continueWithout}
              </Link>
            </CardFooter>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
