import { Coins, Cpu, IndianRupee, Layers, Wallet, Zap } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { StatCard } from "../../components/stat-card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import {
  useAdminUsage,
  useUpdateWalletBalance,
} from "../../hooks/use-admin-queries";

export function UsagePage() {
  const usageQuery = useAdminUsage();
  const updateWallet = useUpdateWalletBalance();
  const data = usageQuery.data;

  const [walletInput, setWalletInput] = useState("100");

  useEffect(() => {
    if (data?.wallet) {
      setWalletInput(String(data.wallet.startingCreditsInr));
    }
  }, [data?.wallet]);

  if (usageQuery.isLoading) {
    return (
      <div className="text-sm font-bold text-[var(--bujila-muted)]">
        Loading Sarvam token, credit & ₹ ledger...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-sm font-bold text-[var(--bujila-danger)]">
        Unable to load usage data.
      </div>
    );
  }

  const { wallet, summary, byProduct, byFeature, recentLogs } = data;

  function handleSaveWallet(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(walletInput);
    if (!Number.isFinite(num) || num < 0) return;
    updateWallet.mutate(num);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--bujila-primary)]">
              <Wallet className="w-4 h-4" />
              Sarvam Prepaid Credits & INR Wallet
            </div>
            <div className="text-2xl font-chalk text-[var(--bujila-text)]">
              ₹{wallet.remainingCreditsInr.toFixed(2)} left{" "}
              <span className="text-sm font-sans font-bold text-[var(--bujila-muted)]">
                ({wallet.remainingCreditsInr.toFixed(2)} credits remaining of ₹
                {wallet.startingCreditsInr.toFixed(2)})
              </span>
            </div>
            <p className="text-xs font-semibold text-[var(--bujila-muted)]">
              Sarvam AI does not expose a public balance API, so Bujila tracks
              every request&apos;s cost in ₹ (1 credit = ₹1) against your
              configured Sarvam Billing starting balance.
            </p>
          </div>
          <form
            onSubmit={handleSaveWallet}
            className="flex items-center gap-2 shrink-0"
          >
            <Input
              type="number"
              step="0.01"
              min={0}
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              className="w-32"
              aria-label="Starting Sarvam balance in INR"
            />
            <Button
              type="submit"
              variant="outline"
              disabled={updateWallet.isPending}
            >
              {updateWallet.isPending ? "Saving..." : "Set Starting ₹"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <StatCard
          icon={<Zap className="w-4 h-4 text-[var(--bujila-primary)]" />}
          label="Total Requests"
          value={summary.totalRequests}
        />
        <StatCard
          icon={<Cpu className="w-4 h-4 text-[var(--bujila-sky)]" />}
          label="Input Tokens"
          value={summary.totalInputTokens.toLocaleString()}
        />
        <StatCard
          icon={<Cpu className="w-4 h-4 text-[var(--bujila-success)]" />}
          label="Output Tokens"
          value={summary.totalOutputTokens.toLocaleString()}
        />
        <StatCard
          icon={<Layers className="w-4 h-4 text-[var(--bujila-yellow-edge)]" />}
          label="Total Tokens"
          value={summary.totalTokens.toLocaleString()}
        />
        <StatCard
          icon={<Coins className="w-4 h-4 text-[var(--bujila-primary)]" />}
          label="Credits Used"
          value={summary.totalCreditsUsed.toFixed(4)}
        />
        <StatCard
          icon={<IndianRupee className="w-4 h-4 text-[var(--bujila-danger)]" />}
          label="Total Cost (₹)"
          value={`₹${summary.totalCostInr.toFixed(4)}`}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Where It Went — By Feature
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--bujila-track)] text-left text-xs uppercase text-[var(--bujila-muted)]">
                  <th className="py-2 pr-3">Feature</th>
                  <th className="py-2 pr-3">Reqs</th>
                  <th className="py-2 pr-3">In / Out Tokens</th>
                  <th className="py-2 pr-3">Credits</th>
                  <th className="py-2">Cost (₹)</th>
                </tr>
              </thead>
              <tbody>
                {byFeature.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-4 text-center text-[var(--bujila-muted)]"
                    >
                      No AI requests logged yet. Generate a lesson or ask
                      Bujila!
                    </td>
                  </tr>
                ) : (
                  byFeature.map((row) => (
                    <tr
                      key={row.feature}
                      className="border-b border-[var(--bujila-track)]/60"
                    >
                      <td className="py-2 pr-3 font-bold">{row.feature}</td>
                      <td className="py-2 pr-3">{row.requests}</td>
                      <td className="py-2 pr-3">
                        {row.inputTokens.toLocaleString()} /{" "}
                        {row.outputTokens.toLocaleString()}
                      </td>
                      <td className="py-2 pr-3 font-mono">
                        {row.creditsUsed.toFixed(4)}
                      </td>
                      <td className="py-2 font-mono font-bold">
                        ₹{row.costInr.toFixed(4)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spend By Sarvam Product</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--bujila-track)] text-left text-xs uppercase text-[var(--bujila-muted)]">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Reqs</th>
                  <th className="py-2 pr-3">Tokens</th>
                  <th className="py-2 pr-3">Credits</th>
                  <th className="py-2">Cost (₹)</th>
                </tr>
              </thead>
              <tbody>
                {byProduct.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-4 text-center text-[var(--bujila-muted)]"
                    >
                      No product spend recorded yet.
                    </td>
                  </tr>
                ) : (
                  byProduct.map((row) => (
                    <tr
                      key={row.product}
                      className="border-b border-[var(--bujila-track)]/60"
                    >
                      <td className="py-2 pr-3 font-bold">{row.product}</td>
                      <td className="py-2 pr-3">{row.requests}</td>
                      <td className="py-2 pr-3">
                        {row.totalTokens.toLocaleString()}
                      </td>
                      <td className="py-2 pr-3 font-mono">
                        {row.creditsUsed.toFixed(4)}
                      </td>
                      <td className="py-2 font-mono font-bold">
                        ₹{row.costInr.toFixed(4)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Per-Request Token, Credit & ₹ Audit Log (Latest 100)
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs md:text-sm">
            <thead>
              <tr className="border-b border-[var(--bujila-track)] text-left text-xs uppercase text-[var(--bujila-muted)]">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Where It Went</th>
                <th className="py-2 pr-3">Product / Model</th>
                <th className="py-2 pr-3">Input</th>
                <th className="py-2 pr-3">Output</th>
                <th className="py-2 pr-3">Chars</th>
                <th className="py-2 pr-3">Credits</th>
                <th className="py-2 pr-3">Cost (₹)</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody>
              {recentLogs.map((log) => (
                <tr
                  key={log.id}
                  className="border-b border-[var(--bujila-track)]/50"
                >
                  <td className="py-2 pr-3 whitespace-nowrap text-[var(--bujila-muted)]">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="py-2 pr-3 font-bold">{log.feature}</td>
                  <td className="py-2 pr-3">
                    {log.product} ({log.model})
                  </td>
                  <td className="py-2 pr-3">{log.inputTokens}</td>
                  <td className="py-2 pr-3">{log.outputTokens}</td>
                  <td className="py-2 pr-3">{log.charactersUsed}</td>
                  <td className="py-2 pr-3 font-mono">
                    {log.creditsUsed.toFixed(5)}
                  </td>
                  <td className="py-2 pr-3 font-mono font-bold">
                    ₹{log.costInr.toFixed(5)}
                  </td>
                  <td className="py-2 pr-3">{log.latencyMs}ms</td>
                  <td className="py-2 pr-3">
                    <Badge
                      variant={
                        log.status === "success" ? "success" : "destructive"
                      }
                    >
                      {log.status}
                    </Badge>
                  </td>
                  <td className="py-2 text-[var(--bujila-muted)] max-w-xs truncate">
                    {log.details ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
