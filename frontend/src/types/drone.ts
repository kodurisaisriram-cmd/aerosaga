export type DroneStatus = "ONLINE" | "OFFLINE" | "RETURNING";
export type MissionStep = "TAKEOFF" | "NAVIGATE" | "DROP PACKAGE" | "RETURN TO BASE" | "OFFLINE";
export type ConnectionState = "CONNECTING" | "CONNECTED" | "DISCONNECTED";

export interface Drone {
  id: string;
  latitude: number;
  longitude: number;
  altitude: number;
  speed: number;
  battery: number;
  status: DroneStatus;
  mission: MissionStep;
}

export interface BackendMission {
  missionId: string;
  droneId: string;
  source?: string;
  destination: string;
  status: string;
  progress?: number;
  currentStep?: string;
  recoveryStatus?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SimulatedMission {
  missionId: string;
  droneId: string;
  status: string;
}
