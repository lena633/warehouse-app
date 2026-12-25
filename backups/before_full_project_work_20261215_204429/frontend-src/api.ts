import axios from 'axios';
import { UserRole } from './types';

export const api = axios.create({
  baseURL: 'http://localhost:8001/api/v1',
});

export const setApiRole = (role: UserRole) => {
  api.defaults.headers.common['X-User-Role'] = role;
};

setApiRole('seller');
