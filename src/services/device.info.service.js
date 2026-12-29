const DEVICE_TYPES = ['ANDROID', 'IOS', 'WEB']; // matches the Prisma DeviceType enum exactly — no UNKNOWN

function detectDeviceTypeFromUserAgent(userAgent = '') {
  const ua = userAgent.toLowerCase();
  if (/android/.test(ua)) return 'ANDROID';
  if (/iphone|ipad|ipod/.test(ua)) return 'IOS';
  // Anything else (browsers, or a native client with no recognizable UA)
  // falls back to WEB — the enum has no UNKNOWN value, so this must
  // always return one of the three valid values, never a guess-string.
  return 'WEB';
}

exports.deviceInfo = (req) => {
  const headers = req.headers || {};
  const userAgent = headers['user-agent'] || '';

  const explicitType = String(headers['x-device-type'] || '').toUpperCase();
  const deviceType = DEVICE_TYPES.includes(explicitType)
    ? explicitType
    : detectDeviceTypeFromUserAgent(userAgent);

  // x-forwarded-for can be a comma-separated chain (client, proxy1, proxy2...)
  // — the first entry is the original client. req.ip is the fallback, but
  // only reflects the true client IP if `app.set('trust proxy', ...)` is
  // configured correctly upstream of this — otherwise it's the proxy's IP.
  const forwardedFor = String(headers['x-forwarded-for'] || '')
    ?.split(',')[0]
    ?.trim();
  const ipAddress = forwardedFor || req.ip || null;

  return {
    deviceId: headers['x-device-id'] || null,
    deviceType,
    deviceName: headers['x-device-name'] || null,
    appVersion: headers['x-app-version'] || null,
    osVersion: headers['x-os-version'] || null,
    fcmToken: headers['x-fcm-token'] || null,
    ipAddress,
    // Not a UserSession column — included for logging/debugging
    // alongside the structured fields. Drop this key before passing
    // the object straight into prisma.userSession.create() if you'd
    // rather not carry it through, or just destructure around it.
    userAgent,
  };
};
