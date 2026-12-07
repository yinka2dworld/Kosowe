function assertProductionApiUrl(value) {
  let apiUrl;
  try {
    apiUrl = new URL(String(value || '').trim());
  } catch {
    throw new Error('Set EXPO_PUBLIC_API_URL to the deployed HTTPS API URL ending in /api.');
  }

  if (
    apiUrl.protocol !== 'https:' ||
    !apiUrl.hostname ||
    apiUrl.pathname.replace(/\/+$/, '') !== '/api' ||
    apiUrl.search ||
    apiUrl.hash ||
    apiUrl.username ||
    apiUrl.password
  ) {
    throw new Error('EXPO_PUBLIC_API_URL must be an HTTPS URL ending in /api.');
  }
}

module.exports = ({ config }) => {
  const apiUrl = String(process.env.EXPO_PUBLIC_API_URL || config.extra?.apiUrl || '').trim();
  const isEasReleaseBuild =
    Boolean(process.env.EAS_BUILD_PROFILE) && process.env.EAS_BUILD_PROFILE !== 'development';

  if (process.env.NODE_ENV === 'production' || isEasReleaseBuild) {
    assertProductionApiUrl(apiUrl);
  }

  return {
    ...config,
    extra: {
      ...config.extra,
      apiUrl,
    },
  };
};
