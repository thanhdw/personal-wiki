import messages from "@/messages/vi.json";

type MessageKey = keyof typeof messages;

/** Display text by key; returns the key itself when missing so gaps show on screen. */
export function t(key: MessageKey | (string & {})): string {
  return (messages as Record<string, string>)[key] ?? key;
}
