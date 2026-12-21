module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    // Explicit opt-in for a local, isolated development build only.
    usesCleartextTraffic: process.env.ALLOW_INSECURE_DEV_HTTP === 'true',
  },
});
