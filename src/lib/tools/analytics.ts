/**
 * Client-side calculator analytics. Zero PII: the event carries only the
 * calculator slug, never the amounts or options the visitor entered.
 * No-op unless GTM has initialised `window.dataLayer` (GTM_ID set).
 */
import { pushDataLayerEvent } from "@/lib/auth-helpers";

/** Wait for typing to settle before counting a result. */
const SETTLE_MS = 1500;

const sent = new Set<string>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Call after a calculator renders a valid result. Sends `calculator_submit`
 * once per calculator per page view, after input has settled.
 */
export function trackCalculatorSubmit(tool: string): void {
  if (sent.has(tool)) return;
  const pending = timers.get(tool);
  if (pending) clearTimeout(pending);
  timers.set(
    tool,
    setTimeout(() => {
      timers.delete(tool);
      if (sent.has(tool)) return;
      sent.add(tool);
      pushDataLayerEvent({ event: "calculator_submit", tool });
    }, SETTLE_MS),
  );
}
