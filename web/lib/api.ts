/**
 * Typed API client for the Adaptive Multi-LLM Router backend.
 *
 * All backend calls go through this module.
 * No provider API keys or secrets are used here.
 */

import type {
  ChatPreferences,
  ChatResponse,
  ErrorDetail,
  HealthResponse,
  RoutingInfo,
  StreamDoneEvent,
  StreamMetaEvent,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

class ApiError extends Error {
  public errorCode: string;
  public requestId: string;
  public statusCode: number;

  constructor(detail: ErrorDetail, statusCode: number) {
    super(detail.message);
    this.name = "ApiError";
    this.errorCode = detail.error_code;
    this.requestId = detail.request_id;
    this.statusCode = statusCode;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail: ErrorDetail;
    try {
      const body = await response.json();
      detail = body.detail || body;
    } catch {
      detail = {
        error_code: "unknown_error",
        message: "An unexpected error occurred. Please try again.",
        request_id: response.headers.get("x-request-id") || "",
      };
    }
    throw new ApiError(detail, response.status);
  }
  return response.json();
}

/** Health check */
export async function checkHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE}/health`);
  return handleResponse<HealthResponse>(response);
}

/** Non-streaming chat */
export async function sendChat(
  message: string,
  preferences: ChatPreferences,
  conversationId: string | null = null
): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE}/api/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      preferences,
      conversation_id: conversationId,
      stream: false,
    }),
  });
  return handleResponse<ChatResponse>(response);
}

/** Streaming chat — returns an async iterator of parsed SSE events */
export async function* streamChat(
  message: string,
  preferences: ChatPreferences,
  conversationId: string | null = null,
  signal?: AbortSignal
): AsyncGenerator<StreamEvent> {
  const response = await fetch(`${API_BASE}/api/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      preferences,
      conversation_id: conversationId,
      stream: true,
    }),
    signal,
  });

  if (!response.ok) {
    let detail: ErrorDetail;
    try {
      const body = await response.json();
      detail = body.detail || body;
    } catch {
      detail = {
        error_code: "stream_error",
        message: "Failed to start streaming response.",
        request_id: response.headers.get("x-request-id") || "",
      };
    }
    throw new ApiError(detail, response.status);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      let currentEvent = "";
      for (const line of lines) {
        if (line.startsWith("event: ")) {
          currentEvent = line.slice(7).trim();
        } else if (line.startsWith("data: ")) {
          const data = line.slice(6);
          try {
            const parsed = JSON.parse(data);
            yield { event: currentEvent, data: parsed };
          } catch {
            // Skip malformed data
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

// ─── Stream event type ───

export interface StreamEvent {
  event: string;
  data: StreamMetaEvent | { routing: RoutingInfo } | { text: string } | StreamDoneEvent | { error_code: string; message: string };
}

export { ApiError };
