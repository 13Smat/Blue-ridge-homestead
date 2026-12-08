import type { WelcomeReceipt } from "./welcome.ts";
import { welcomeLine } from "./welcome.ts";
import "./welcome.css";

export function WelcomeBack({
  receipt,
  onCollect,
}: {
  readonly receipt: WelcomeReceipt | null;
  readonly onCollect: () => void;
}) {
  if (receipt === null) {
    return null;
  }
  return (
    <div className="welcome" data-welcome="panel">
      <p>{welcomeLine(receipt)}</p>
      <button type="button" data-welcome="collect" onClick={onCollect}>
        Collect
      </button>
    </div>
  );
}
