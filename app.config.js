module.exports = ({ config }) => {
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  const iosKey = process.env.GOOGLE_MAPS_IOS_API_KEY;
  const mapOptions = {
    ...(androidKey ? { androidGoogleMapsApiKey: androidKey } : {}),
    ...(iosKey ? { iosGoogleMapsApiKey: iosKey } : {}),
  };
  const mapsPlugin = Object.keys(mapOptions).length ? [['react-native-maps', mapOptions]] : [];

  return {
    ...config,
    plugins: [...(config.plugins ?? []), ...mapsPlugin],
  };
};
