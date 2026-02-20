const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();

const withScheme = rawApiUrl
  ? (/^https?:\/\//i.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`)
  : 'http://localhost:3000';

const normalizedApiUrl = withScheme.replace(/\/$/, '');

export const API_URL = normalizedApiUrl;

export const resolveMediaUrl = (pathOrUrl: string | null | undefined): string => {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${API_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
};
