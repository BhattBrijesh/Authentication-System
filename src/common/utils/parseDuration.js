exports.parseDuration = (duration) => {
  const units = { s: 1000, m: 60000, h: 3600000, d: 86400000 };

  if (typeof duration !== 'string' || duration.trim() === '') {
    throw new Error(
      `Invalid duration: expected a string like "30d", got ${JSON.stringify(duration)}`
    );
  }

  const match = duration.trim().match(/^(\d+)([smhd])$/);
  if (!match) {
    throw new Error(
      `Invalid duration format: "${duration}" — expected e.g. "30s", "15m", "2h", "30d"`
    );
  }

  return parseInt(match[1], 10) * units[match[2]];
};
