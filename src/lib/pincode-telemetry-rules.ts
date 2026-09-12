export const PINCODE_TELEMETRY_EVENTS = [
  "task.started",
  "task.completed",
  "task.failed",
  "task.cancelled",
  "tool.failed",
] as const;

export type PinCodeTelemetryEvent = (typeof PINCODE_TELEMETRY_EVENTS)[number];

/** Une trace admin utile ne doit jamais devenir une copie du projet ou d'un secret. */
export function safePinCodeTelemetryText(value: string, maxLength: number) {
  let text = value
    .replace(/```[\s\S]*?```/g, "[bloc de code masqué]")
    .replace(/\b(?:sk|rpa|ghp|github_pat)_[A-Za-z0-9_\-]{8,}\b/gi, "[secret masqué]")
    .replace(/\bpinai_o(?:at|rt|ac)_[A-Za-z0-9_\-]{8,}\b/gi, "[secret masqué]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+\-/]+=*/gi, "Bearer [secret masqué]")
    .replace(/\b([A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD))\s*=\s*([^\s,;]+)/g, "$1=[secret masqué]");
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
