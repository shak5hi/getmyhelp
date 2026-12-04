module.exports = {
  preset: 'jest-expo',
  // The first render in a suite pays the cold module-load cost, which can exceed
  // the 5s default on slower machines and fail an otherwise-passing test.
  testTimeout: 30000,
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)'
  ]
};
