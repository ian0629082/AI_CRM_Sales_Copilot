import { apiRequest } from "@/lib/api/client";
import type { TodayPrioritiesResponse } from "@/lib/api/types";

export function getTodayPriorities(): Promise<TodayPrioritiesResponse> {
  return apiRequest<TodayPrioritiesResponse>("/copilot/today-priorities", { method: "POST" });
}
