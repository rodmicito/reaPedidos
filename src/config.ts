const isDevVite = typeof window !== 'undefined' && window.location.port === '5190';
const isCapacitorOrApp =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'capacitor:' ||
    (window.location.hostname === 'localhost' && window.location.port !== '5190'));
const isRemoteAdminHost =
  typeof window !== 'undefined' && window.location.hostname === '62.238.63.225';

const HETZNER_URL = 'http://91.98.118.57:8092';
const HETZNER_WS = 'ws://91.98.118.57:8092';

export const API_BASE = isDevVite
  ? 'http://localhost:4000/api'
  : isCapacitorOrApp || isRemoteAdminHost
    ? `${HETZNER_URL}/api`
    : `${typeof window !== 'undefined' ? window.location.origin : HETZNER_URL}/api`;

export const WS_URL = isDevVite
  ? 'ws://localhost:4000'
  : isCapacitorOrApp || isRemoteAdminHost
    ? HETZNER_WS
    : typeof window !== 'undefined'
      ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`
      : HETZNER_WS;
