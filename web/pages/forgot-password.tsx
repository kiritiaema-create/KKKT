"use client";

import { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset } from "@/supabase/auth";

const emailSchema = z.string().email("Enter a valid email address.");

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const parsedEmail = emailSchema.safeParse(email.trim());
    if (!parsedEmail.success) {
      setError(parsedEmail.error.issues[0]?.message ?? "Enter a valid email.");
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(
        parsedEmail.data,
        `${window.location.origin}/reset-password?flow=recovery`,
      );
      setSent(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not send a recovery email. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Head>
        <title>Reset Password - MetaWave Gospel</title>
        <meta
          name="description"
          content="Request a secure password reset link for MetaWave Gospel."
        />
      </Head>
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card/70 p-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold">Forgot your password?</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Enter the email address on your account and we’ll send a reset
              link.
            </p>
          </div>
          {sent ? (
            <p role="status" className="text-center text-sm">
              If an account exists for that email, a password reset link has
              been sent. Check your inbox and spam folder.
            </p>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-2"
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Sending..." : "Send reset link"}
              </Button>
            </form>
          )}
          <p className="text-center text-sm text-muted-foreground">
            <Link href="/login" className="text-primary hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
