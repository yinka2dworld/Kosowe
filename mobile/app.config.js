
function assertProductionApiUrl(value) {
  let apiUrl;

  try {
    apiUrl = new URL(String(value || '').trim());
  } catch {
    throw new Error(
      'Set EXPO_PUBLIC_API_URL to the deployed HTTPS API URL ending in /api.'
    );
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
    throw new Error(
      'EXPO_PUBLIC_API_URL must be an HTTPS URL ending in /api.'
    );
  }
}

module.exports = ({ config }) => {
  const isEasReleaseBuild =
    Boolean(process.env.EAS_BUILD_PROFILE) &&
    process.env.EAS_BUILD_PROFILE !== 'development';

  const configuredApiUrl = String(
    process.env.EXPO_PUBLIC_API_URL || config.extra?.apiUrl || ''
  ).trim();

  const isLoopbackApiUrl =
    /^(https?:\/\/)(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/api\/?$/i.test(
      configuredApiUrl
    );

  const apiUrl =
    isEasReleaseBuild && isLoopbackApiUrl
      ? 'https://kosowe-server.onrender.com/api'
      : configuredApiUrl;

  if (process.env.NODE_ENV === 'production' || isEasReleaseBuild) {
    assertProductionApiUrl(apiUrl);
  }

  return {
    ...config,

    name: config.name || 'Kosowe',
    slug: config.slug || 'kosowe',

    // Native Android application configuration
    android: {
      ...config.android,
      package: config.android?.package || 'com.rainio.kosowe',
    },

    // Expo plugins
    plugins: [
      ...(config.plugins || []),
      'expo-sharing',
      'expo-notifications',
    ],

    extra: {
      ...config.extra,
      apiUrl,
      company: 'RainIO Technologies Limited',

      eas: {
        ...config.extra?.eas,
      },
    },
  };
};

