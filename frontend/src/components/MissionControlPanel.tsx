import { useEffect, useState } from "react";
import type { BackendMission, SimulatedMission } from "../types/drone";

const API_BASE = "http://localhost:8080/api";

interface Props {
  selectedDroneId: string | null;
}

const ACTIVE_STATUSES = new Set([
  "ACTIVE",
  "IN_PROGRESS",
  "RETURNING_TO_BASE",
  "ABORT_REQUESTED",
  "ABORTING",
]);

export default function MissionControlPanel({ selectedDroneId }: Props) {
  const [missions, setMissions] = useState<BackendMission[]>([]);
  const [simMissions, setSimMissions] = useState<SimulatedMission[]>([]);
  const [activeTab, setActiveTab] = useState<"backend" | "simulation">("backend");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const [droneId, setDroneId] = useState(selectedDroneId ?? "DRONE-01");
  const [source, setSource] = useState("Warehouse-Alpha");
  const [destination, setDestination] = useState("Hospital-North");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (selectedDroneId) {
      setDroneId(selectedDroneId);
    }
  }, [selectedDroneId]);

  async function fetchBackendMissions() {
    try {
      const res = await fetch(`${API_BASE}/missions`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: BackendMission[] = await res.json();
      setMissions(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load missions");
    } finally {
      setLoading(false);
    }
  }

  async function fetchSimMissions() {
    try {
      const res = await fetch(`${API_BASE}/simulation/missions`);
      if (!res.ok) return;
      const data: SimulatedMission[] = await res.json();
      setSimMissions(data);
    } catch {
      // Simulation endpoint optional when backend is offline
    }
  }

  useEffect(() => {
    fetchBackendMissions();
    fetchSimMissions();

    const interval = window.setInterval(() => {
      fetchBackendMissions();
      if (activeTab === "simulation") {
        fetchSimMissions();
      }
    }, 3000);

    return () => window.clearInterval(interval);
  }, [activeTab]);

  // Poll live Temporal workflow progress for active missions.
  useEffect(() => {
    const active = missions.filter((m) => ACTIVE_STATUSES.has(m.status));
    if (active.length === 0) return;

    const timer = window.setInterval(async () => {
      for (const m of active) {
        try {
          const res = await fetch(`${API_BASE}/missions/${m.missionId}/progress`);
          if (res.ok) {
            const updated: BackendMission = await res.json();
            setMissions((prev) =>
              prev.map((item) =>
                item.missionId === updated.missionId ? { ...item, ...updated } : item
              )
            );
          }
        } catch {
          // Ignore transient polling failures
        }
      }
    }, 2500);

    return () => window.clearInterval(timer);
  }, [missions]);

  async function handleCreateAndStart(autoStart: boolean) {
    if (!droneId.trim() || !destination.trim()) {
      setError("Drone ID and Destination are required.");
      return;
    }

    setCreating(true);
    setError("");

    try {
      const createRes = await fetch(`${API_BASE}/missions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          droneId: droneId.trim(),
          source: source.trim() || "Base-HQ",
          destination: destination.trim(),
        }),
      });

      if (!createRes.ok) {
        const msg = await createRes.text();
        throw new Error(msg || `Create failed: ${createRes.status}`);
      }

      let created: BackendMission = await createRes.json();

      if (autoStart) {
        const startRes = await fetch(`${API_BASE}/missions/${created.missionId}/start`, {
          method: "POST",
        });
        if (!startRes.ok) {
          const msg = await startRes.text();
          throw new Error(msg || `Start failed: ${startRes.status}`);
        }
        created = await startRes.json();
      }

      setMissions((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create mission");
    } finally {
      setCreating(false);
    }
  }

  async function handleStartMission(missionId: string) {
    setActionBusyId(missionId);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/missions/${missionId}/start`, {
        method: "POST",
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Start failed: ${res.status}`);
      }
      const updated: BackendMission = await res.json();
      setMissions((prev) =>
        prev.map((m) => (m.missionId === missionId ? updated : m))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start mission");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleAbortMission(missionId: string) {
    setActionBusyId(missionId);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/missions/${missionId}/abort`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Operator emergency stop from dashboard" }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Abort failed: ${res.status}`);
      }
      const updated: BackendMission = await res.json();
      setMissions((prev) =>
        prev.map((m) => (m.missionId === missionId ? updated : m))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to abort mission");
    } finally {
      setActionBusyId(null);
    }
  }

  return (
    <section className="mission-panel">
      <div className="mission-panel-header">
        <div>
          <div className="panel-title" style={{ padding: 0 }}>Mission Control & Orchestration</div>
          <h3 style={{ margin: "4px 0 0" }}>Temporal & Fleet Missions</h3>
        </div>
        <div className="tab-group">
          <button
            type="button"
            className={`tab-btn ${activeTab === "backend" ? "active" : ""}`}
            onClick={() => setActiveTab("backend")}
          >
            Backend Missions ({missions.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "simulation" ? "active" : ""}`}
            onClick={() => setActiveTab("simulation")}
          >
            Simulated Fleet ({simMissions.length})
          </button>
        </div>
      </div>

      {activeTab === "backend" && (
        <>
          <div className="mission-form">
            <div className="form-field">
              <label>Drone ID</label>
              <input
                type="text"
                value={droneId}
                onChange={(e) => setDroneId(e.target.value)}
                placeholder="DRONE-01"
              />
            </div>
            <div className="form-field">
              <label>Source</label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Warehouse-Alpha"
              />
            </div>
            <div className="form-field">
              <label>Destination</label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Hospital-North"
              />
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="btn-primary"
                disabled={creating}
                onClick={() => handleCreateAndStart(true)}
              >
                {creating ? "Launching..." : "Create & Launch"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={creating}
                onClick={() => handleCreateAndStart(false)}
              >
                Create Pending
              </button>
            </div>
          </div>

          {error && <div className="mission-error">{error}</div>}

          {loading ? (
            <p className="muted-text">Loading missions from backend...</p>
          ) : missions.length === 0 ? (
            <p className="muted-text">
              No database missions yet. Use "Create &amp; Launch" above to start a Temporal drone workflow.
            </p>
          ) : (
            <div className="mission-grid">
              {missions.map((m) => {
                const progressVal = m.progress ?? 0;
                const isPending = m.status === "PENDING";
                const isActive = ACTIVE_STATUSES.has(m.status);
                const canAbort =
                  m.status === "ACTIVE" ||
                  m.status === "IN_PROGRESS" ||
                  m.status === "RETURNING_TO_BASE";

                return (
                  <div key={m.missionId} className="mission-card">
                    <div className="mission-card-top">
                      <div>
                        <strong className="mission-drone">{m.droneId}</strong>
                        <span className="mission-id-sub" title={m.missionId}>
                          {m.missionId.slice(0, 8)}...
                        </span>
                      </div>
                      <span className={`mission-status-badge status-${m.status.toLowerCase()}`}>
                        {m.status}
                      </span>
                    </div>

                    <div className="mission-route">
                      {m.source || "Base"} &rarr; {m.destination}
                    </div>

                    <div className="mission-step">
                      Step: <strong>{m.currentStep || "Pending"}</strong>
                    </div>

                    <div className="progress-bar-wrap">
                      <div
                        className="progress-bar-fill"
                        style={{ width: `${Math.max(0, Math.min(100, progressVal))}%` }}
                      />
                    </div>
                    <div className="progress-meta">
                      <span>{progressVal.toFixed(0)}%</span>
                      <span>Recovery: {m.recoveryStatus || "NOT_STARTED"}</span>
                    </div>

                    {(isPending || canAbort || isActive) && (
                      <div className="mission-card-actions">
                        {isPending && (
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            disabled={actionBusyId === m.missionId}
                            onClick={() => handleStartMission(m.missionId)}
                          >
                            Start Mission
                          </button>
                        )}
                        {canAbort && (
                          <button
                            type="button"
                            className="btn-danger btn-sm"
                            disabled={actionBusyId === m.missionId}
                            onClick={() => handleAbortMission(m.missionId)}
                          >
                            Emergency Abort
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === "simulation" && (
        <div className="sim-mission-grid">
          {simMissions.length === 0 ? (
            <p className="muted-text">No simulated missions available (backend offline).</p>
          ) : (
            simMissions.map((sm) => (
              <div key={sm.missionId} className="sim-mission-item">
                <span className="sim-id">{sm.missionId}</span>
                <strong>{sm.droneId}</strong>
                <span className="sim-status">{sm.status}</span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
