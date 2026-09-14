export const PINCODE_TELEMETRY_EVENTS = [
  "task.started",
  "task.completed",
  "task.failed",
  "task.cancelled",
  "task.blocked",
  "task.waiting",
  "task.resumed",
  "task.heartbeat",
  "tool.failed",
  "verification",
] as const;

export type PinCodeTelemetryEvent = (typeof PINCODE_TELEMETRY_EVENTS)[number];

export const PINCODE_TELEMETRY_STATUSES = ["RUNNING", "WARNING", "BLOCKED", "WAITING", "COMPLETED", "FAILED", "CANCELLED"] as const;
export type PinCodeTelemetryStatus = (typeof PINCODE_TELEMETRY_STATUSES)[number];
export const PINCODE_TERMINAL_STATUSES = ["COMPLETED", "FAILED", "CANCELLED"] as const;

export function isPinCodeTerminal(status: PinCodeTelemetryStatus) {
  return (PINCODE_TERMINAL_STATUSES as readonly string[]).includes(status);
}

export function isPinCodeFinalEvent(event: string) {
  return ["task.completed", "task.failed", "task.cancelled", "task.blocked"].includes(event);
}

/** Final states are sticky; a heartbeat only reports liveness, never recovery. */
export function nextPinCodeStatus(current: PinCodeTelemetryStatus, event: PinCodeTelemetryEvent | "provider.failed" | "model.requested", supplied?: PinCodeTelemetryStatus): PinCodeTelemetryStatus {
  if (isPinCodeTerminal(current)) return current;
  if (event === "task.completed") return supplied === "WARNING" ? "WARNING" : "COMPLETED";
  if (event === "task.failed") return "FAILED";
  if (event === "task.cancelled") return "CANCELLED";
  if (event === "task.blocked") return "BLOCKED";
  if (event === "task.waiting") return "WAITING";
  if (event === "task.resumed") return "RUNNING";
  if (event === "tool.failed" || event === "provider.failed") return "WARNING";
  if (event === "verification" && supplied && !isPinCodeTerminal(supplied)) return supplied;
  return current;
}

/** Best-effort filtering of common secrets. Never promise exhaustive masking. */
export function safePinCodeTelemetryText(value: string, maxLength: number) {
  let text = value
    .replace(/```[\s\S]*?(?:```|$)/g, "[bloc de code masqué]")
    .replace(/-----BEGIN [^-\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\r\n]*PRIVATE KEY-----|$)/gi, "[clé privée masquée]")
    .replace(/\b(?:sk[-_](?:proj[-_])?|rpa_|gh[pousr]_|github_pat_|xox[baprs]-)[A-Za-z0-9_\-]{8,}\b/gi, "[secret masqué]")
    .replace(/\bpinai_[A-Za-z0-9_\-]{8,}\b/gi, "[secret masqué]")
    .replace(/\b(?:Bearer|Basic)\s+(?!\[secret masqué\])[A-Za-z0-9._~+\-/]+=*/gi, "[autorisation masquée]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[jeton masqué]")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s/@]+:[^\s/@]+@/gi, "[identifiants masqués]@")
    .replace(/(["']?(?:[\w.-]*(?:key|token|secret|password|passwd|authorization|cookie|credential)[\w.-]*)["']?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|(?!\[secret masqué\])[^\s,;&}\]]+)/gi, "$1[secret masqué]");
  text = text.replace(/\s+/g, " ").trim();
  if (!text) return "Tâche PinCode";
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

export function safePinCodeTask(value: string) {
  return safePinCodeTelemetryText(value, 600);
}

export function safePinCodeError(value: string) {
  return safePinCodeTelemetryText(value, 1_500);
}

export function pinCodeRetentionDays(value = process.env.PINCODE_TELEMETRY_RETENTION_DAYS) {
  const days = Number(value ?? 30);
  return Number.isInteger(days) && days >= 1 && days <= 365 ? days : 30;
}
