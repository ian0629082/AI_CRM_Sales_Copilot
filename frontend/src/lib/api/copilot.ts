import { apiRequest } from "@/lib/api/client";
import type { AgentSearchResponse, TodayPrioritiesResponse } from "@/lib/api/types";

export function getTodayPriorities(): Promise<TodayPrioritiesResponse> {
  return apiRequest<TodayPrioritiesResponse>("/copilot/today-priorities", { method: "POST" });
}

export function searchLeadsWithAgent(question: string): Promise<AgentSearchResponse> {
  return apiRequest<AgentSearchResponse>("/agent/search-leads", {
    method: "POST",
    body: { question },
  });
}
