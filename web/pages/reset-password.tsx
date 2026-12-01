"use client";

import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { z } from "zod";
import { supabase } from "@/supabase/client";
import {
  isRecoveryRedirect,
  updateRecoveredPassword,
} from "@/supabase/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters.");

export default function ResetPasswordPage() {
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (
        event === "PASSWORD_RECOVERY" ||
        (session &&
          isRecoveryRedirect(window.location.search, window.location.hash))
      ) {
        setHasRecoverySession(true);
        setCheckingSession(false);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError) {
          setError(sessionError.message);
        }
        setHasRecoverySession(
          Boolean(data.session) &&
            isRecoveryRedirect(window.location.search, window.location.hash),
        );
        setCheckingSession(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not validate the recovery link.",
        );
        setCheckingSession(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const parsedPassword = passwordSchema.safeParse(password);
    if (!parsedPassword.success) {
      setError(
        parsedPassword.error.issues[0]?.message ??
          "Choose a password with at least 6 characters.",
      );
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!hasRecoverySession) {
      setError("This reset link is invalid or expired. Request a new link.");
      return;
    }

    setSubmitting(true);
    try {
      await updateRecoveredPassword(password);
      setUpdated(true);
      await supabase.auth.signOut();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not update the password. Request a new reset link.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Head>
        <title>Choose a New Password - MetaWave Gospel</title>
        <meta
          name="description"
          content="Set a new password for your MetaWave Gospel account."
        />
      </Head>
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card/70 p-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold">Choose a new password</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Use at least 6 characters.
            </p>
          </div>
          {checkingSession ? (
            <p
              role="status"
              className="text-center text-sm text-muted-foreground"
            >
              Checking your reset link...
            </p>
          ) : updated ? (
            <div className="space-y-4 text-center">
              <p role="status">
                Your password has been updated. Sign in with your new password.
              </p>
              <Link href="/login">
                <Button className="w-full">Go to sign in</Button>
              </Link>
            </div>
          ) : !hasRecoverySession ? (
            <div className="space-y-4 text-center">
              <p role="alert" className="text-sm text-destructive">
                {error || "This reset link is invalid or expired."}
              </p>
              <Link href="/forgot-password">
                <Button className="w-full">Request a new reset link</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <div>
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="mt-2"
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Updating..." : "Update password"}
              </Button>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
