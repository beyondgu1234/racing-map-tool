import axios from 'axios';
import { message } from 'antd';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

// 429(限流)统一友好提示
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response && err.response.status === 429) {
      message.error('请求过于频繁,请稍后再试');
    }
    return Promise.reject(err);
  }
);

// 组别
export const groupApi = {
  list: () => api.get('/groups'),
  get: (id) => api.get(`/groups/${id}`),
  create: (data) => api.post('/groups', data),
  update: (id, data) => api.put(`/groups/${id}`, data),
  delete: (id) => api.delete(`/groups/${id}`),
};

// 车辆
export const carApi = {
  list: (params) => api.get('/cars', { params }),
  get: (id) => api.get(`/cars/${id}`),
  search: (keyword) => api.get('/cars/search', { params: { keyword } }),
  findByGroup: (groupId) => api.get(`/cars/group/${groupId}`),
  create: (data) => api.post('/cars', data),
  update: (id, data) => api.put(`/cars/${id}`, data),
  delete: (id) => api.delete(`/cars/${id}`),
};

// 地图
export const mapApi = {
  list: () => api.get('/maps'),
  get: (id) => api.get(`/maps/${id}`),
  search: (keyword) => api.get('/maps/search', { params: { keyword } }),
  create: (data) => api.post('/maps', data),
  update: (id, data) => api.put(`/maps/${id}`, data),
  delete: (id) => api.delete(`/maps/${id}`),
};

// 评分类型
export const scoreTypeApi = {
  list: () => api.get('/score-types'),
  get: (id) => api.get(`/score-types/${id}`),
  create: (data) => api.post('/score-types', data),
  update: (id, data) => api.put(`/score-types/${id}`, data),
  delete: (id) => api.delete(`/score-types/${id}`),
};

// 分数
export const scoreApi = {
  list: () => api.get('/scores'),
  get: (id) => api.get(`/scores/${id}`),
  findByCar: (carId, tier = 0) => api.get(`/scores/car/${carId}`, { params: { tier } }),
  findByMap: (mapId) => api.get(`/scores/map/${mapId}`),
  teamQuery: (members) => api.post('/scores/team', members),
  create: (data) => api.post('/scores', data),
  update: (id, data) => api.put(`/scores/${id}`, data),
  delete: (id) => api.delete(`/scores/${id}`),
};

// 排位禁图识别
export const banApi = {
  parseBan: (files, members) => {
    const form = new FormData();
    files.forEach(f => form.append('files', f));
    form.append('members', JSON.stringify(members.map(m => ({ carId: m.carId, tier: m.tier }))));
    return api.post('/scores/ban/ocr', form, { timeout: 180000 });
  },
};

// 赛季
export const seasonApi = {
  list: () => api.get('/seasons'),
  active: () => api.get('/seasons/active'),
  get: (id) => api.get(`/seasons/${id}`),
  create: (data) => api.post('/seasons', data),
  update: (id, data) => api.put(`/seasons/${id}`, data),
  activate: (id) => api.post(`/seasons/${id}/activate`),
  delete: (id) => api.delete(`/seasons/${id}`),
};

// 赛季地图
export const seasonMapApi = {
  list: (seasonId) => api.get('/season-maps', { params: { seasonId } }),
  batchUpsert: (rows) => api.post('/season-maps/batch', rows),
  delete: (id) => api.delete(`/season-maps/${id}`),
};

// 系统参数
export const settingApi = {
  list: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
};

// 公告/更新记录
export const contentApi = {
  list: (type) => api.get('/contents', { params: type ? { type } : {} }),
};

// 访客统计
export const statsApi = {
  visit: (visitorId) => api.post('/stats/visit', { visitorId }),
  get: () => api.get('/stats'),
};

// 数据导入
export const importApi = {
  run: (request) => api.post('/import', request),
};

export default api;
