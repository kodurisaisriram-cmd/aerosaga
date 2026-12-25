import { useCallback, useEffect, useMemo, useState } from "react";
import Header from "./components/Header";
import CesiumMap, { type FocusTarget } from "./components/CesiumMap";
import DroneList from "./components/DroneList";
import DroneDetails from "./components/DroneDetails";
import WorkflowPanel from "./components/WorkflowPanel";
import MissionControlPanel from "./components/MissionControlPanel";
import { initialDrones } from "./data/mockDrones";
import type { ConnectionState, Drone } from "./types/drone";

interface TelemetryMessage {
  droneId: string;
  latitude: number;
  longitude: number;
  altitude: number;
  speed: number;
  battery: number;
  status: string;
  mission: string;
  timestamp: number;
}

export default function App() {
  const [drones, setDrones] = useState<Drone[]>(initialDrones);
  const [selectedId, setSelectedId] = useState<string | null>("DRONE-07");
  const [wsState, setWsState] = useState<ConnectionState>("CONNECTING");
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);

  const selectedDrone = useMemo(
    () => drones.find((d) => d.id === selectedId) ?? null,
    [drones, selectedId]
  );

  const selectDrone = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  const handleFlyTo = useCallback((drone: Drone) => {
    setFocusTarget({
      id: drone.id,
      longitude: drone.longitude,
      latitude: drone.latitude,
      altitude: drone.altitude,
      seq: Date.now(),
    });
  }, []);

  // Receive live telemetry from the Spring Boot simulation WebSocket.
  useEffect(() => {
    let stopped = false;
    let reconnectTimer: number | undefined;
    let socket: WebSocket | undefined;

    function connect() {
      if (stopped) return;
      setWsState("CONNECTING");

      socket = new WebSocket("ws://localhost:8080/ws/simulation");

      socket.onopen = () => {
        if (!stopped) {
          setWsState("CONNECTED");
        }
      };

      socket.onmessage = (event: MessageEvent) => {
        try {
          const telemetry: TelemetryMessage = JSON.parse(event.data);

          if (
            !telemetry.droneId ||
            !Number.isFinite(telemetry.latitude) ||
            !Number.isFinite(telemetry.longitude) ||
            !Number.isFinite(telemetry.altitude) ||
            !Number.isFinite(telemetry.speed) ||
            !Number.isFinite(telemetry.battery)
          ) {
            return;
          }

          setDrones((current) =>
            current.map((drone) => {
              if (drone.id !== telemetry.droneId) {
                return drone;
              }

              const nextStatus: Drone["status"] =
                telemetry.status === "OFFLINE"
                  ? "OFFLINE"
                  : telemetry.status === "RETURNING" || telemetry.battery <= 20
                  ? "RETURNING"
                  : "ONLINE";

              const nextMission: Drone["mission"] =
                nextStatus === "OFFLINE"
                  ? "OFFLINE"
                  : telemetry.mission === "RETURN TO BASE" ||
                    telemetry.mission === "RETURNING"
                  ? "RETURN TO BASE"
                  : telemetry.mission === "TAKEOFF"
                  ? "TAKEOFF"
                  : telemetry.mission === "DROP PACKAGE" ||
                    telemetry.mission === "DROP"
                  ? "DROP PACKAGE"
                  : "NAVIGATE";

              return {
                ...drone,
                latitude: telemetry.latitude,
                longitude: telemetry.longitude,
                altitude: telemetry.altitude,
                speed: telemetry.speed,
                battery: telemetry.battery,
                status: nextStatus,
                mission: nextMission,
              };
            })
          );
        } catch (error) {
          console.error("Invalid telemetry message:", error);
        }
      };

      socket.onerror = () => {
        if (!stopped) {
          setWsState("DISCONNECTED");
        }
      };

      socket.onclose = () => {
        if (!stopped) {
          setWsState("DISCONNECTED");
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
    }

    connect();

    return () => {
      stopped = true;
      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
      }
      socket?.close();
    };
  }, []);

  const online = drones.filter((d) => d.status === "ONLINE").length;
  const offline = drones.filter((d) => d.status === "OFFLINE").length;
  const returning = drones.filter((d) => d.status === "RETURNING").length;

  return (
    <div className="app">
      <Header online={online} total={drones.length} wsState={wsState} />

      <section className="fleet-summary">
        <div className="fleet-summary-card online-card">
          <span>ONLINE</span>
          <strong>{online}</strong>
        </div>

        <div className="fleet-summary-card offline-card">
          <span>OFFLINE</span>
          <strong>{offline}</strong>
        </div>

        <div className="fleet-summary-card returning-card">
          <span>RETURNING</span>
          <strong>{returning}</strong>
        </div>

        <div className="fleet-summary-card total-card">
          <span>TOTAL DRONES</span>
          <strong>{drones.length}</strong>
        </div>
      </section>

      <main className="dashboard">
        <DroneList
          drones={drones}
          selectedId={selectedId}
          onSelect={selectDrone}
        />

        <section className="map-card">
          <div className="map-heading">
            <div>
              <span className="globe-icon">🌍</span>
              <strong>3D EARTH</strong>
            </div>
            <span className={`live-pill ${wsState === "CONNECTED" ? "connected" : "offline"}`}>
              {wsState === "CONNECTED" ? "LIVE TELEMETRY" : "SIMULATION STANDBY"}
            </span>
          </div>

          <CesiumMap
            drones={drones}
            selectedId={selectedId}
            onSelect={selectDrone}
            focusTarget={focusTarget}
          />
        </section>

        <DroneDetails drone={selectedDrone} onFlyTo={handleFlyTo} />
      </main>

      <WorkflowPanel drone={selectedDrone} />

      <MissionControlPanel selectedDroneId={selectedId} />

      <footer>
        AeroSaga Mission Control • React + CesiumJS • Spring Boot + Temporal Workflow Engine
      </footer>
    </div>
  );
}
