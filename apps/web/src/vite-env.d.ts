/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Build number from CI; "dev" locally. */
  readonly VITE_APP_VERSION?: string;
  /** Overrides the API origin (default: same origin on the web, the instance's Worker in the APK). */
  readonly VITE_API_BASE?: string;
  /** The Google OAuth web client id (R17); empty in local builds, which use the dev sign-in. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** Which app this build is: spanish (default) or polish (src/instances.ts, ADR 0003). */
  readonly VITE_INSTANCE?: string;
}
