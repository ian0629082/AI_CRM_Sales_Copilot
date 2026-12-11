"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown, Plus } from "lucide-react";

import { TodayPriorities } from "@/components/copilot/today-priorities";
import { AgentSearch } from "@/components/copilot/agent-search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { FollowUpItem } from "@/lib/api/types";
import { useAllLeads, useFollowUps } from "@/lib/hooks/use-leads";
import {
  LEAD_LEVEL_CLASS,
  LEAD_LEVEL_LABEL,
  LEAD_STATUS_CLASS,
  LEAD_STATUS_LABEL,
  LEAD_STATUS_ORDER,
} from "@/lib/lead-display";

const VISIBLE_FOLLOW_UPS = 4;

function Stat({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  accent?: string;
}) {
  return (
    <Card className="shadow-none">
      <CardContent className="flex min-h-28 flex-col justify-between gap-2 p-4 sm:p-5">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div>
          <p className={`text-3xl font-semibold tracking-tight tabular-nums ${accent ?? ""}`}>{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function FollowUpRow({ item }: { item: FollowUpItem }) {
  const { lead } = item;
  return (
    <li>
      <Link
        href={`/leads/${lead.id}`}
        className="group flex min-w-0 items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium group-hover:underline">{lead.name}</span>
            <Badge variant="secondary" className={LEAD_STATUS_CLASS[lead.status]}>
              {LEAD_STATUS_LABEL[lead.status]}
            </Badge>
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{item.reason}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-semibold tabular-nums">{lead.lead_score ?? 0}</span>
          <span className="block text-[11px] text-muted-foreground">分</span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

function FollowUpList({
  title,
  description,
  items,
  emptyText,
  tone,
}: {
  title: string;
  description: string;
  items: FollowUpItem[];
  emptyText: string;
  tone: "amber" | "blue" | "slate";
}) {
  const [expanded, setExpanded] = useState(false);
  const visibleItems = expanded ? items : items.slice(0, VISIBLE_FOLLOW_UPS);
  const toneClass = {
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
    blue: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  }[tone];

  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-none">
      <CardHeader className="gap-1 border-b bg-muted/20 px-4 py-4 sm:px-5">
        <CardTitle className="flex items-center gap-2 text-base">
          {title}
          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${toneClass}`}>
            {items.length}
          </span>
        </CardTitle>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent className="px-2 py-2 sm:px-3">
        {items.length === 0 ? (
          <p className="px-3 py-7 text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <>
            <ol className="divide-y divide-border/70">
              {visibleItems.map((item) => (
                <FollowUpRow key={item.lead.id} item={item} />
              ))}
            </ol>
            {items.length > VISIBLE_FOLLOW_UPS ? (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((current) => !current)}
                className="mt-1 flex w-full items-center justify-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                {expanded ? "收合名單" : `顯示其餘 ${items.length - VISIBLE_FOLLOW_UPS} 位`}
                <ChevronDown className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data: leads, isLoading } = useAllLeads();
  const { data: followUps, isLoading: followUpsLoading } = useFollowUps();

  if (isLoading || !leads || followUpsLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-12 w-56" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      </div>
    );
  }

  const items = leads.items;
  const hot = items.filter((lead) => lead.lead_level === "HOT").length;
  const warm = items.filter((lead) => lead.lead_level === "WARM").length;
  const won = items.filter((lead) => lead.status === "WON").length;
  const lost = items.filter((lead) => lead.status === "LOST").length;
  const closed = won + lost;
  const conversionRate = closed > 0 ? Math.round((won / closed) * 100) : null;

  const needFollowUp =
    (followUps?.viewing_confirm.length ?? 0) +
    (followUps?.new_uncontacted.length ?? 0) +
    (followUps?.due.length ?? 0);

  const funnel = LEAD_STATUS_ORDER.map((status) => ({
    status,
    count: items.filter((lead) => lead.status === status).length,
  }));
  const funnelMax = Math.max(1, ...funnel.map(({ count }) => count));

  return (
    <div className="space-y-7 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-widest text-muted-foreground">每日工作台</p>
          <h1 className="text-3xl font-semibold tracking-tight">今天先處理這些客戶</h1>
          <p className="text-sm text-muted-foreground">先看需要聯絡的人，再掌握整體進度。</p>
        </div>
        <Button nativeButton={false} render={<Link href="/leads/new" />}>
          <Plus className="size-4" aria-hidden="true" />
          新增客戶
        </Button>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="follow-up-heading" className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 id="follow-up-heading" className="text-lg font-semibold">待辦名單</h2>
              <span className="rounded-full bg-foreground px-2.5 py-0.5 text-xs font-semibold text-background tabular-nums">
                {needFollowUp} 位
              </span>
            </div>
            <Link href="/leads" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground hover:underline">
              查看全部客戶 <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {followUps && followUps.viewing_confirm.length > 0 ? (
            <FollowUpList
              title="明天帶看，今天確認"
              description="先確認時間與地點，避免明天白跑一趟。"
              items={followUps.viewing_confirm}
              emptyText=""
              tone="amber"
            />
          ) : null}
          <FollowUpList
            title="新進未聯絡"
            description="把第一次聯絡安排在前面。"
            items={followUps?.new_uncontacted ?? []}
            emptyText="目前沒有未聯絡的新客戶。"
            tone="blue"
          />
          <FollowUpList
            title="到期跟進"
            description="提醒日已到，依逾期時間排序。"
            items={followUps?.due ?? []}
            emptyText="今天沒有到期的跟進。"
            tone="slate"
          />

          {followUps && followUps.muted_count > 0 ? (
            <p className="px-1 text-xs text-muted-foreground">
              另有 {followUps.muted_count} 位客戶已關閉提醒，可在客戶列表辨識 🔕 標記。
            </p>
          ) : null}
        </section>

        <aside aria-label="Copilot 輔助">
          <TodayPriorities />
        </aside>
      </div>

      <section aria-labelledby="overview-heading" className="space-y-4 border-t pt-6">
        <div>
          <h2 id="overview-heading" className="text-lg font-semibold">業務概況</h2>
          <p className="text-sm text-muted-foreground">以下數字來自目前客戶資料。</p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="待跟進" value={needFollowUp} hint="需要聯絡的客戶" accent="text-amber-700 dark:text-amber-400" />
          <Stat label="高意願" value={hot} hint={`中意願 ${warm} 位`} accent="text-rose-700 dark:text-rose-400" />
          <Stat label="客戶總數" value={leads.total} hint="目前名單" />
          <Stat
            label="已結案成交率"
            value={conversionRate === null ? "—" : `${conversionRate}%`}
            hint={closed === 0 ? "還沒有結案的客戶" : `${won} 成交 / ${closed} 已結案`}
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Card className="gap-0 shadow-none">
            <CardHeader className="gap-1">
              <CardTitle className="text-base">客戶階段分佈</CardTitle>
              <p className="text-xs text-muted-foreground">各階段目前有多少位客戶</p>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {funnel.map(({ status, count }) => (
                <div key={status} className="flex items-center gap-3">
                  <span className="w-14 shrink-0 text-xs text-muted-foreground">{LEAD_STATUS_LABEL[status]}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-foreground/70" style={{ width: `${(count / funnelMax) * 100}%` }} />
                  </div>
                  <span className="w-7 shrink-0 text-right text-sm tabular-nums">{count}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="gap-0 shadow-none">
            <CardHeader className="gap-1">
              <CardTitle className="text-base">意願分佈</CardTitle>
              <p className="text-xs text-muted-foreground">依目前 Lead Score 分類</p>
            </CardHeader>
            <CardContent className="divide-y">
              {(["HOT", "WARM", "COLD"] as const).map((level) => (
                <div key={level} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <Badge variant="secondary" className={LEAD_LEVEL_CLASS[level]}>{LEAD_LEVEL_LABEL[level]}</Badge>
                  <span className="text-xl font-semibold tabular-nums">
                    {items.filter((lead) => lead.lead_level === level).length}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">位</span>
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-labelledby="agent-heading" className="space-y-3 border-t pt-6">
        <div>
          <h2 id="agent-heading" className="text-lg font-semibold">用條件找客戶</h2>
          <p className="text-sm text-muted-foreground">需要跨名單查找時，再使用 Agent 搜尋。</p>
        </div>
        <AgentSearch />
      </section>
    </div>
  );
}
