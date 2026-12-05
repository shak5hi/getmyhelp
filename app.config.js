// Extends the static config in app.json.
// On EAS Build the Firebase config files are injected via secret "file" env vars
// (they're gitignored and never uploaded with the project). Locally we fall back
// to the files on disk so `expo run`/prebuild keep working.
//
// APP_ENV=dev-server points the app at https://dev-admin.getmyhelp.in/api
// (Razorpay Test Mode) and labels it "GetMyHelp Dev". Unset = production.
const appEnv = process.env.APP_ENV;

module.exports = ({ config }) => ({
  ...config,
  name: appEnv === "dev-server" ? "GetMyHelp Dev" : config.name,
  extra: { ...config.extra, ...(appEnv ? { environment: appEnv } : {}) },
  ios: {
    ...config.ios,
    googleServicesFile:
      process.env.GOOGLE_SERVICES_INFO_PLIST ?? config.ios?.googleServicesFile,
  },
  android: {
    ...config.android,
    googleServicesFile:
      process.env.GOOGLE_SERVICES_JSON ?? config.android?.googleServicesFile,
  },
});
