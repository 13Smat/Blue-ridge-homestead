import { useState } from "react";
import "./settings.css";

export function AnalyticsSettings({
  optedOut,
  onOptOut,
}: {
  readonly optedOut: boolean;
  readonly onOptOut: (optedOut: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="settings">
      <button
        type="button"
        className="settings__open"
        data-hud="settings"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        Settings
      </button>
      {open ? (
        <div className="settings__panel" data-settings="panel">
          <p className="settings__notice">Anonymous gameplay stats help us improve the game. No personal data.</p>
          <button
            type="button"
            className="settings__switch"
            data-settings="analytics"
            role="switch"
            aria-checked={!optedOut}
            onClick={() => onOptOut(!optedOut)}
          >
            {optedOut ? "Analytics off" : "Analytics on"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
