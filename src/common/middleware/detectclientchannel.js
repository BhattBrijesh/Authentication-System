const detectClientChannel = (req, res, next) => {
  // Primary signal: your own app sets this header explicitly.
  const explicit = req.headers['x-client-platform'];
  if (explicit === 'app' || explicit === 'web') {
    req.clientChannel = explicit;
    return next();
  }

  // Fallback heuristic only — spoofable, don't treat as authoritative.
  const ua = req.headers['user-agent'] || '';
  const looksLikeApp = /YourAppName|okhttp|Dart|CFNetwork/i.test(ua); // match your actual app's UA
  req.clientChannel = looksLikeApp ? 'app' : 'web';
  next();
};

module.exports = { detectClientChannel };
