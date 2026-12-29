// authMiddleware.js
const { verifyTokenWithRevocationCheck } = require('@/services/jwt.service');

const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or malformed Authorization header' });
    }
    const redisClient = global.client; // Assuming you have a global Redis client instance
    const token = authHeader.slice('Bearer '.length);

    const decoded = await verifyTokenWithRevocationCheck(token, 'access', redisClient);
    req.user = { id: decoded.userId, mobile: decoded.mobile, sessionId: decoded.sessionId };
    next();
  } catch (err) {
    if (err.code === 'SESSION_REVOKED') {
      return res.status(401).json({ error: 'Session has been revoked' });
    }
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Access token expired' });
    }
    return res.status(401).json({ error: 'Invalid access token' });
  }
};

module.exports = { requireAuth };
