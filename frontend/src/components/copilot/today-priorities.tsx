"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

import { RequestIdHint } from "@/components/request-id-hint";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getTodayPriorities } from "@/lib/api/copilot";
import type { TodayPrioritiesResponse } from "@/lib/api/types";

export function TodayPriorities() {
  const [result, setResult] = useState<TodayPrioritiesResponse | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      setResult(await getTodayPriorities());
    } catch (cause) {
      setError(cause);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="overflow-hidden border-amber-300/60 dark:border-amber-700/50">
      <CardHeader className="gap-3 bg-amber-50/70 sm:flex sm:flex-row sm:items-center sm:justify-between dark:bg-amber-950/20">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            今日優先聯絡
          </CardTitle>
          <p className="text-sm text-muted-foreground">今天最值得聯絡哪些客戶？為什麼？</p>
        </div>
        <Button onClick={() => void run()} disabled={loading} className="w-full sm:w-auto">
          {loading ? "正在整理待辦…" : result ? "重新詢問" : "詢問 Copilot"}
        </Button>
      </CardHeader>
      {Boolean(result || error) && (
        <CardContent className="space-y-4 pt-4" aria-live="polite">
          {error ? (
            <div role="alert" className="space-y-1 text-sm text-destructive">
              <p>{error instanceof Error ? error.message : "暫時無法整理，請稍後再試。"}</p>
              <RequestIdHint error={error} />
            </div>
          ) : null}
          {result ? (
            <>
              <p className="text-sm leading-relaxed">{result.overview}</p>
              {result.priorities.length > 0 && (
                <ol className="divide-y rounded-lg border">
                  {result.priorities.map((item, index) => (
                    <li key={item.lead_id} className="p-3 sm:p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <Link href={`/leads/${item.lead_id}`} className="font-semibold underline-offset-2 hover:underline">
                          {item.name}
                        </Link>
                        <span className="ml-auto text-sm font-semibold tabular-nums">{item.score} 分</span>
                      </div>
                      <p className="mt-2 text-sm">{item.reason}</p>
                      {item.score_reasons.length > 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          計分依據：{item.score_reasons.join("・")}
                        </p>
                      )}
                      <p className="mt-2 text-sm text-amber-900 dark:text-amber-300">
                        建議下一步：{item.action}
                      </p>
                      <Link href={`/leads/${item.lead_id}`} className="mt-2 inline-flex items-center gap-1 text-xs font-medium underline-offset-2 hover:underline">
                        查看客戶紀錄 <ArrowRight className="size-3" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
              {result.total_due > result.priorities.length && (
                <p className="text-xs text-muted-foreground">
                  另有 {result.total_due - result.priorities.length} 位待跟進客戶，請查看下方完整清單。
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                名單順序、提醒原因與分數由 CRM 規則產生；AI 只整理下一步。每人每日最多詢問 3 次。
              </p>
            </>
          ) : null}
        </CardContent>
      )}
    </Card>
  );
}
