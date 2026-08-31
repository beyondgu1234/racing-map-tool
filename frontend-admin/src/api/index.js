import axios from 'axios';
import { message } from 'antd';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response && err.response.status === 429) {
      message.error('请求过于频繁,请稍后再试');
    }
    if (err.response && err.response.status === 401 && !String(err.config.url).includes('/auth/login')) {
      localStorage.removeItem('admin_token');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = (import.meta.env.PROD ? '/admin/' : '/') + 'login';
      }
    }
    return Promise.reject(err);
  }
);

// 认证
export const authApi = {
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/password', data),
};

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
  list: () => api.get('/cars'),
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
  batchDelete: (ids) => api.post('/scores/batch-delete', ids),
  batchUpdateScoreType: (ids, scoreTypeId) => api.post('/scores/batch-type', { ids, scoreTypeId }),
  reconcileSeasonType: () => api.post('/scores/reconcile-season-type'),
  backfillWeather: () => api.post('/scores/backfill-weather'),
  reclassifyTypes: () => api.post('/scores/reclassify-types'),
};

// 图片识别导入
export const ocrApi = {
  parse: (files, carId, tier) => {
    const form = new FormData();
    files.forEach(f => form.append('files', f));
    form.append('carId', carId);
    form.append('tier', tier ?? 5);
    return api.post('/scores/ocr/parse', form, { timeout: 180000 });
  },
  importData: (data) => api.post('/scores/ocr/import', data, { timeout: 60000 }),
  exportExcel: (data) => api.post('/scores/ocr/export', data, {
    responseType: 'blob',
    timeout: 60000,
  }),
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
  list: () => api.get('/contents'),
  create: (data) => api.post('/contents', data),
  update: (id, data) => api.put(`/contents/${id}`, data),
  delete: (id) => api.delete(`/contents/${id}`),
};

// 访客统计
export const statsApi = {
  get: () => api.get('/stats'),
};

// 数据导入
export const importApi = {
  run: (request) => api.post('/import', request),
  template: (type) => api.get('/import/template', { params: { type }, responseType: 'blob' }),
  excel: (type, file) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/import/excel', form, { params: { type } });
  },
};

export default api;
