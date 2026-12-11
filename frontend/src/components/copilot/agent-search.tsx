"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";

import { RequestIdHint } from "@/components/request-id-hint";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { searchLeadsWithAgent } from "@/lib/api/copilot";
import type { AgentSearchResponse } from "@/lib/api/types";

export function AgentSearch() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AgentSearchResponse | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    if (question.trim().length < 3) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(await searchLeadsWithAgent(question.trim()));
    } catch (cause) {
      setError(cause);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2 text-base">
          <Search className="size-4" aria-hidden="true" />
          Agent 找客戶
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          用地區、預算、跟進狀態或分數找名單。例如：找北屯預算 2000 萬以下的客戶。
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={(event) => { event.preventDefault(); void run(); }} className="space-y-3">
          <Textarea
            aria-label="想找哪些客戶"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={200}
            placeholder="例如：找北屯、預算 2000 萬以下、目前需要跟進的客戶"
            rows={2}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">提問會送至 OpenAI，請只填查詢條件。地區比對 CRM 已儲存的文字；結果只讀取你自己的客戶。每次模型呼叫都計入每日額度。</p>
            <Button type="submit" disabled={loading || question.trim().length < 3} className="shrink-0">
              {loading ? "正在查詢…" : "查找客戶"}
            </Button>
          </div>
        </form>
        {error ? (
          <div role="alert" className="space-y-1 text-sm text-destructive">
            <p>{error instanceof Error ? error.message : "暫時無法查詢，請稍後再試。"}</p>
            <RequestIdHint error={error} />
          </div>
        ) : null}
        {result ? (
          <div aria-live="polite" className="space-y-3">
            <p className="text-sm">{result.overview}</p>
            <p className="text-xs text-muted-foreground">
              符合 {result.total_matches} 位{result.total_matches > result.leads.length ? `，顯示前 ${result.leads.length} 位` : ""}；這次使用 {result.api_calls_used} 次模型呼叫。
            </p>
            {result.leads.length > 0 ? (
              <ol className="divide-y rounded-lg border">
                {result.leads.map((lead) => (
                  <li key={lead.lead_id} className="space-y-1 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/leads/${lead.lead_id}`} className="font-semibold underline-offset-2 hover:underline">{lead.name}</Link>
                      <span className="tabular-nums">{lead.score} 分</span>
                    </div>
                    <p className="text-muted-foreground">
                      {lead.location ?? "地區未填"}・{lead.budget_max ? `預算上限 ${Math.round(lead.budget_max / 10000).toLocaleString()} 萬` : "預算未填"}
                    </p>
                    {lead.follow_up_reason ? <p>{lead.follow_up_reason}</p> : null}
                    {lead.score_reasons.length > 0 ? <p className="text-xs text-muted-foreground">計分依據：{lead.score_reasons.join("・")}</p> : null}
                    <Link href={`/leads/${lead.lead_id}`} className="inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline">
                      查看客戶紀錄 <ArrowRight className="size-3" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
