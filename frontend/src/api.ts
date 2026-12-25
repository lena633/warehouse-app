import axios from 'axios';
import type { UserRole } from './types';

export const api = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
});

export const setApiRole = (role: UserRole) => {
  api.defaults.headers.common['X-User-Role'] = role;
};

setApiRole('seller');
