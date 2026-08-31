import apiClient from './apiClient';
import type {
  Season,
  Vehicle,
  IntersectionRequest,
  IntersectionResponse,
  RegisterRequest,
  UserInfo,
  LoginRequest,
} from '../types';

export async function getPublicSeasons(): Promise<Season[]> {
  const res = await apiClient.get('/seasons');
  return res.data;
}

export async function getPublicVehicles(): Promise<Vehicle[]> {
  const res = await apiClient.get('/vehicles');
  return res.data;
}

export async function queryIntersection(data: IntersectionRequest): Promise<IntersectionResponse> {
  const res = await apiClient.post('/query/intersection', data);
  return res.data;
}

export async function register(data: RegisterRequest): Promise<UserInfo> {
  const res = await apiClient.post('/auth/register', data);
  return res.data;
}

export async function userLogin(data: LoginRequest): Promise<UserInfo> {
  const res = await apiClient.post('/auth/user/login', data);
  return res.data;
}

export async function getUserMe(): Promise<UserInfo> {
  const res = await apiClient.get('/auth/user/me');
  return res.data;
}
