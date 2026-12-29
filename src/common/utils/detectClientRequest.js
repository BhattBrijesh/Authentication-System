function detectClient(req) {
  // explicit header takes priority — most reliable
  const explicit = req.headers['x-client-type'];
  if (explicit === 'mobile' || explicit === 'web') return explicit;

  // fallback to user-agent sniffing
  const ua = req.headers['user-agent'] ?? '';
  if (/okhttp|dart|CFNetwork|expo|ReactNative/i.test(ua)) return 'mobile';
  if (/mozilla|chrome|safari|firefox|edge/i.test(ua)) return 'web';

  return 'unknown';
}

module.exports = detectClient;
