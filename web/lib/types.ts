/**
 * Shared TypeScript types matching the backend API contract.
 * Keep these in sync with backend/app/schemas/api.py.
 */

export type RoutingPriority = "quality" | "balanced" | "speed" | "cost";
export type MessageRole = "user" | "assistant" | "system";
export type TaskCategory =
  | "general"
  | "coding"
  | "creative"
  | "analysis"
  | "math"
  | "summarization"
  | "translation"
  | "conversation";

// ─── Request types ───

export interface ChatPreferences {
  priority: RoutingPriority;
  local_only: boolean;
  max_cost_per_request: number | null;
}

export interface ChatRequest {
  conversation_id: string | null;
  message: string;
  preferences: ChatPreferences;
  stream: boolean;
}

// ─── Response types ───

export interface RoutingInfo {
  selected_model: string;
  selected_model_display_name: string;
  provider: string;
  task_category: TaskCategory;
  routing_reason: string;
  candidate_count: number;
  fallback_used: boolean;
  routing_overhead_ms: number | null;
  estimated_cost: number | null;
  router_type: string;
}

export interface UsageInfo {
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_tokens: number | null;
}

export interface ChatResponse {
  request_id: string;
  conversation_id: string;
  message: string;
  role: MessageRole;
  routing: RoutingInfo;
  usage: UsageInfo | null;
  latency_ms: number | null;
  created_at: string;
}

export interface ErrorDetail {
  error_code: string;
  message: string;
  request_id: string;
  details?: Record<string, unknown>;
}

export interface HealthResponse {
  status: string;
  version: string;
  environment: string;
  providers: Record<string, boolean>;
  timestamp: string;
}

// ─── Streaming event types ───

export interface StreamMetaEvent {
  request_id: string;
  conversation_id: string;
}

export interface StreamRoutingEvent {
  routing: RoutingInfo;
}

export interface StreamTokenEvent {
  text: string;
}

export interface StreamDoneEvent {
  usage: UsageInfo | null;
  latency_ms: number | null;
}

export interface StreamErrorEvent {
  error_code: string;
  message: string;
}

// ─── UI types ───

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  routing?: RoutingInfo;
  usage?: UsageInfo | null;
  latency_ms?: number | null;
  isStreaming?: boolean;
  error?: string;
  timestamp: Date;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}
