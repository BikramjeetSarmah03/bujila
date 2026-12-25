import type React from "react";
import { useState } from "react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { useSignInAdmin } from "../../hooks/use-admin-queries";

export function AdminLoginCard() {
  const [email, setEmail] = useState("admin@bujila.in");
  const [password, setPassword] = useState("Admin@12345");
  const [authError, setAuthError] = useState("");
  const signInMutation = useSignInAdmin();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    signInMutation.mutate(
      { email, password },
      {
        onError: (err) => {
          setAuthError(err instanceof Error ? err.message : "Sign in failed");
        },
      },
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bujila-outer-bg)] p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader>
          <img
            src="/bujilo-wordmark.png"
            alt="Bujila wordmark"
            className="h-14 w-auto object-contain self-start rounded-lg"
          />
          <Badge className="w-fit mt-2">Bujila Content Ops</Badge>
          <CardTitle className="text-2xl pt-1">
            Reviewer & Admin Sign In
          </CardTitle>
          <p className="text-sm font-semibold text-[var(--bujila-muted)]">
            Review AI-generated episodes, verify NCERT sources, and triage
            learner reports.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {authError && (
              <div className="p-3 rounded-[14px] bg-[var(--bujila-danger-bg)] text-[var(--bujila-danger)] text-sm font-bold">
                {authError}
              </div>
            )}
            <div>
              <label className="block text-sm font-bold text-[var(--bujila-text)] mb-1">
                Email
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-[var(--bujila-text)] mb-1">
                Password
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={signInMutation.isPending}
            >
              {signInMutation.isPending
                ? "Signing in..."
                : "Sign In to Admin Portal"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
