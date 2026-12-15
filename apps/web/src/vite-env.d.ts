/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Build number from CI; "dev" locally. */
  readonly VITE_APP_VERSION?: string;
  /** The production origin, for the Android app; empty on the web (same origin). */
  readonly VITE_API_BASE?: string;
  /** The Google OAuth web client id (R17); empty in local builds, which use the dev sign-in. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
