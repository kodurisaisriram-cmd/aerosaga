import type { Drone } from "../types/drone";

interface Props {
  drone: Drone | null;
  onFlyTo?: (drone: Drone) => void;
}

export default function DroneDetails({ drone, onFlyTo }: Props) {
  if (!drone) {
    return (
      <aside className="details-panel empty-panel">
        <div className="panel-title">Drone Details</div>
        <p>Select a drone marker or drone from the list.</p>
      </aside>
    );
  }

  const batteryColor =
    drone.battery <= 20 ? "#ef4444" : drone.battery <= 50 ? "#f59e0b" : "#36d399";

  return (
    <aside className="details-panel">
      <div className="details-header">
        <div>
          <div className="panel-title">Drone Details</div>
          <h2>{drone.id}</h2>
        </div>
        {onFlyTo && (
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => onFlyTo(drone)}
            title="Center 3D map on this drone"
          >
            Focus Map
          </button>
        )}
      </div>

      <div className="status-row">
        <span>Status</span>
        <span className={`badge ${drone.status.toLowerCase()}`}>{drone.status}</span>
      </div>

      <div className="metric-grid">
        <div><span>Battery</span><strong>{drone.battery}%</strong></div>
        <div><span>Altitude</span><strong>{drone.altitude.toFixed(1)} m</strong></div>
        <div><span>Latitude</span><strong>{drone.latitude.toFixed(4)}</strong></div>
        <div><span>Longitude</span><strong>{drone.longitude.toFixed(4)}</strong></div>
        <div><span>Speed</span><strong>{drone.speed.toFixed(1)} km/h</strong></div>
        <div><span>Mission</span><strong>{drone.mission}</strong></div>
      </div>

      <div className="battery-track">
        <div style={{ width: `${Math.max(0, Math.min(100, drone.battery))}%`, background: batteryColor }} />
      </div>
    </aside>
  );
}
