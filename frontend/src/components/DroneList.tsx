import { useMemo, useState } from "react";
import type { Drone, DroneStatus } from "../types/drone";

interface Props {
  drones: Drone[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

type StatusFilter = "ALL" | DroneStatus;

export default function DroneList({ drones, selectedId, onSelect }: Props) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("ALL");

  const filteredDrones = useMemo(() => {
    const query = search.trim().toLowerCase();
    return drones.filter((drone) => {
      if (filter !== "ALL" && drone.status !== filter) return false;
      if (query && !drone.id.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [drones, search, filter]);

  return (
    <aside className="drone-list">
      <div className="panel-title">Fleet ({filteredDrones.length}/{drones.length})</div>

      <div className="list-controls">
        <input
          type="text"
          className="search-input"
          placeholder="Search drone ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-pills">
          {(["ALL", "ONLINE", "RETURNING", "OFFLINE"] as StatusFilter[]).map((status) => (
            <button
              key={status}
              type="button"
              className={`filter-pill ${filter === status ? "active" : ""}`}
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="list-scroll">
        {filteredDrones.length === 0 && (
          <div className="empty-list">No matching drones</div>
        )}
        {filteredDrones.map((drone) => (
          <button
            key={drone.id}
            className={`drone-row ${selectedId === drone.id ? "selected" : ""}`}
            onClick={() => onSelect(drone.id)}
          >
            <span className={`status-dot ${drone.status.toLowerCase()}`} />
            <span className="drone-name">{drone.id}</span>
            <span className="battery-mini">{drone.battery}%</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
