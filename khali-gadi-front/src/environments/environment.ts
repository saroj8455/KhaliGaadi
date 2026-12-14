// Production build. The API is expected on the same origin under /api (reverse proxy),
// or change apiUrl to the deployed backend URL (and add that origin to CORS_ORIGINS in root .env).
export const environment = {
  production: true,
  apiUrl: '/api/v1',
};
