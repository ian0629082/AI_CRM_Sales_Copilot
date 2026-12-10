"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/client";
import type { LeadDetail } from "@/lib/api/types";
import { useCreateInteraction } from "@/lib/hooks/use-interactions";
import { build591Search } from "@/lib/property-search";

export function PropertySearchCard({ lead }: { lead: LeadDetail }) {
  const [city, setCity] = useState("");
  const search = build591Search(lead, city);
  const [listingUrl, setListingUrl] = useState("");
  const [reason, setReason] = useState("");
  const createInteraction = useCreateInteraction(lead.id);

  async function saveRecommendation() {
    let url: URL;
    try {
      url = new URL(listingUrl);
    } catch {
      toast.error("請貼上有效的 591 房源網址");
      return;
    }
    if (url.protocol !== "https:" || url.hostname !== "sale.591.com.tw" ||
        !url.pathname.startsWith("/home/house/detail/")) {
      toast.error("目前只支援 591 售屋房源連結");
      return;
    }
    if (!reason.trim()) {
      toast.error("請填寫推薦理由");
      return;
    }
    try {
      await createInteraction.mutateAsync({
        type: "NOTE",
        content: `推薦房源：${url.toString()}\n推薦理由：${reason.trim()}`,
        next_follow_up_days: 1,
        mute_follow_up: null,
        viewing_scheduled_at: null,
      });
      setListingUrl("");
      setReason("");
      toast.success("已記錄推薦，明天會提醒跟進");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "記錄推薦失敗");
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">房源搜尋與推薦</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">依客戶需求開啟 591 搜尋；房源資訊以 591 頁面為準。</p>
        {search.cityChoices.length > 0 && <label className="block space-y-1">
          <span className="font-medium">搜尋縣市</span>
          <select
            className="flex h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={city || search.resolvedCity}
            onChange={(event) => setCity(event.target.value)}
          >
            <option value="">請選擇縣市</option>
            {search.cityChoices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
          </select>
        </label>}
        <div><p className="font-medium">已帶入</p><p className="text-muted-foreground">{search.applied.join("、") || "目前沒有可自動帶入的條件"}</p></div>
        {search.manual.length > 0 && <div><p className="font-medium">需人工確認</p><p className="text-muted-foreground">{search.manual.join("、")}</p></div>}
        {search.resolvedCity ? (
          <Button nativeButton={false} render={<a href={search.url} target="_blank" rel="noopener noreferrer" />}>
            到 591 搜尋
          </Button>
        ) : (
          <Button disabled>請先選擇縣市</Button>
        )}
        <div className="space-y-2 border-t pt-3">
          <p className="font-medium">記錄已推薦房源</p>
          <Input aria-label="591 房源連結" placeholder="貼上 591 售屋房源連結" value={listingUrl} onChange={(e) => setListingUrl(e.target.value)} />
          <Textarea aria-label="推薦理由" placeholder="推薦理由與待確認事項" value={reason} onChange={(e) => setReason(e.target.value)} />
          <p className="text-xs text-muted-foreground">儲存為客戶互動紀錄，並設定明天跟進。</p>
          <Button variant="outline" onClick={saveRecommendation} disabled={createInteraction.isPending}>記錄推薦</Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function PropertyRecommendationNote({ content }: { content: string }) {
  const [first, ...rest] = content.split("\n");
  if (!first.startsWith("推薦房源：")) return <p className="text-sm whitespace-pre-wrap">{content}</p>;
  const raw = first.slice("推薦房源：".length);
  let href: string | null = null;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && url.hostname === "sale.591.com.tw" &&
        url.pathname.startsWith("/home/house/detail/")) href = url.toString();
  } catch {
    // 一般備註仍照原文顯示。
  }
  if (!href) return <p className="text-sm whitespace-pre-wrap">{content}</p>;
  return <div className="space-y-1 text-sm">
    <a className="text-primary underline" href={href} target="_blank" rel="noopener noreferrer">查看推薦房源（591）</a>
    <p className="whitespace-pre-wrap">{rest.join("\n")}</p>
  </div>;
}
