import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://api.egallegos.me'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Interceptor para agregar token JWT
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Si el servidor rechaza el token (vencido o inválido), cerrar sesión y ir al login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginCall = error.config?.url?.includes('/auth/login')
    if (error.response?.status === 401 && !isLoginCall) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/pareja/login') {
        window.location.href = '/pareja/login'
      }
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  register: (email, password, invite_code) =>
    api.post('/auth/register', { email, password, invite_code }),
  login: (email, password) =>
    api.post('/auth/login', { email, password }),
  getMe: () => api.get('/auth/me'),
}

// Planes API
export const planesAPI = {
  getAll: () => api.get('/planes'),
  create: (nombre, descripcion, link, duracion_minutos = null) =>
    api.post('/planes', { nombre, descripcion, link: link || null, duracion_minutos }),
  update: (id, nombre, descripcion, duracion_minutos, link) =>
    api.put(`/planes/${id}`, { nombre, descripcion, duracion_minutos, link }),
  delete: (id) => api.delete(`/planes/${id}`),
  setHidden: (id, oculto) => api.put(`/planes/${id}`, { oculto }),
}

// Bookings API
export const bookingsAPI = {
  getAll: () => api.get('/bookings'),
  create: (plan_id, fecha, hora_inicio, fecha_fin = null, ocultar_plan = false) =>
    api.post('/bookings', { plan_id, fecha, hora_inicio, fecha_fin, ocultar_plan }),
  getById: (id) => api.get(`/bookings/${id}`),
  delete: (id) => api.delete(`/bookings/${id}`),
  exportIcal: () => api.get('/bookings/export/ical', { responseType: 'blob' }),
  exportGoogleCalendar: () => api.get('/bookings/export/google-calendar'),
}

export default api
// Messages API
export const messagesAPI = {
  getByCategory: (category) => api.get(`/api/messages/${category}`),
}

// Album API
export const albumAPI = {
  getAll: () => api.get('/api/album'),
  create: (body) => api.post('/api/album', body),
  uploadPhoto: (formData) =>
    api.post('/api/album/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  delete: (id) => api.delete(`/api/album/${id}`),
}
