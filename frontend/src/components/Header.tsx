import type { ConnectionState } from "../types/drone";

interface Props {
  online: number;
  total: number;
  wsState: ConnectionState;
}

export default function Header({ online, total, wsState }: Props) {
  const wsLabel =
    wsState === "CONNECTED"
      ? "WS LIVE"
      : wsState === "CONNECTING"
      ? "WS CONNECTING"
      : "WS OFFLINE";

  return (
    <header className="topbar">
      <div>
        <div className="eyebrow">AUTONOMOUS DRONE MISSION CONTROL</div>
        <h1>AeroSaga.io</h1>
      </div>
      <div className="header-right">
        <div className={`ws-pill ${wsState.toLowerCase()}`}>
          <span className="ws-dot" />
          {wsLabel}
        </div>
        <div className="header-fleet-pill">
          <span className="live-dot" />
          <strong>{online}</strong> / {total} online
        </div>
      </div>
    </header>
  );
}
