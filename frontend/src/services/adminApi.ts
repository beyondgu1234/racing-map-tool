import apiClient from './apiClient';
import type {
  LoginRequest,
  LoginResponse,
  Season,
  Vehicle,
  MapInfo,
  VehicleMapBinding,
  Region,
} from '../types';

// Auth
export async function login(data: LoginRequest): Promise<LoginResponse> {
  const res = await apiClient.post('/auth/login', data);
  return res.data;
}

export async function getMe() {
  const res = await apiClient.get('/auth/me');
  return res.data;
}

// Seasons
export async function getAdminSeasons(): Promise<Season[]> {
  const res = await apiClient.get('/admin/seasons');
  return res.data;
}

export async function createSeason(data: Partial<Season>): Promise<Season> {
  const res = await apiClient.post('/admin/seasons', data);
  return res.data;
}

export async function updateSeason(id: number, data: Partial<Season>): Promise<Season> {
  const res = await apiClient.put(`/admin/seasons/${id}`, data);
  return res.data;
}

export async function deleteSeason(id: number): Promise<void> {
  await apiClient.delete(`/admin/seasons/${id}`);
}

// Vehicles
export async function getAdminVehicles(): Promise<Vehicle[]> {
  const res = await apiClient.get('/admin/vehicles');
  return res.data;
}

export async function createVehicle(data: Partial<Vehicle>): Promise<Vehicle> {
  const res = await apiClient.post('/admin/vehicles', data);
  return res.data;
}

export async function updateVehicle(id: number, data: Partial<Vehicle>): Promise<Vehicle> {
  const res = await apiClient.put(`/admin/vehicles/${id}`, data);
  return res.data;
}

export async function deleteVehicle(id: number): Promise<void> {
  await apiClient.delete(`/admin/vehicles/${id}`);
}

// Maps
export async function getAdminMaps(seasonId?: number): Promise<MapInfo[]> {
  const res = await apiClient.get('/admin/maps', {
    params: seasonId ? { seasonId } : {},
  });
  return res.data;
}

export async function createMap(data: Partial<MapInfo>): Promise<MapInfo> {
  const res = await apiClient.post('/admin/maps', data);
  return res.data;
}

export async function updateMap(id: number, data: Partial<MapInfo>): Promise<MapInfo> {
  const res = await apiClient.put(`/admin/maps/${id}`, data);
  return res.data;
}

export async function deleteMap(id: number): Promise<void> {
  await apiClient.delete(`/admin/maps/${id}`);
}

// Regions
export async function getRegions(): Promise<Region[]> {
  const res = await apiClient.get('/admin/regions');
  return res.data;
}

export async function createRegion(data: Partial<Region>): Promise<Region> {
  const res = await apiClient.post('/admin/regions', data);
  return res.data;
}

export async function updateRegion(id: number, data: Partial<Region>): Promise<Region> {
  const res = await apiClient.put(`/admin/regions/${id}`, data);
  return res.data;
}

export async function deleteRegion(id: number): Promise<void> {
  await apiClient.delete(`/admin/regions/${id}`);
}

// Bindings
export async function getBindings(seasonId: number): Promise<VehicleMapBinding[]> {
  const res = await apiClient.get('/admin/bindings', { params: { seasonId } });
  return res.data;
}

export async function saveBindings(
  seasonId: number,
  bindings: VehicleMapBinding[]
): Promise<void> {
  await apiClient.put('/admin/bindings', bindings, { params: { seasonId } });
}

// Import/Export
export async function importData(type: string, file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post(`/admin/import/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.message;
}

export async function exportData(type: string): Promise<void> {
  const res = await apiClient.get(`/admin/export/${type}`, {
    responseType: 'blob',
  });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${type}.xlsx`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
