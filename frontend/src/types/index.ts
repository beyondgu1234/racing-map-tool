export interface Season {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export type GroupType = 'EXTREME' | 'PERFORMANCE' | 'SPORT';

export const GroupTypeLabels: Record<GroupType, string> = {
  EXTREME: '极限组',
  PERFORMANCE: '性能组',
  SPORT: '运动组',
};

export interface Vehicle {
  id: number;
  name: string;
  groupType: string;
  ecuMin: number;
  ecuMax: number;
  iconUrl: string;
  status: string;
}

export interface Region {
  id: number;
  name: string;
}

export interface MapInfo {
  id: number;
  name: string;
  seasonId: number;
  regionId: number;
  isBigPoint: boolean;
}

export interface MapIntersectionItem {
  mapId: number;
  mapName: string;
  vehicleIds: number[];
  intersection: boolean;
  vehicleCount: number;
}

export interface IntersectionRequest {
  seasonId: number;
  vehicleIds: number[];
}

export interface IntersectionResponse {
  maps: MapIntersectionItem[];
  unionCount: number;
  intersectionCount: number;
  hasEmptyVehicle: boolean;
  warningMessage: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  username: string;
  role: string;
}

export interface VehicleMapBinding {
  vehicleId: number;
  vehicleName: string;
  mapIds: number[];
}

export interface SlotConfig {
  vehicleId: number | null;
  alias: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
  nickname?: string;
}

export interface UserInfo {
  token: string;
  username: string;
  nickname: string;
}
