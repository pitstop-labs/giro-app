# Configure Google Login by Environment

This guide covers OAuth configuration for development, preview, and production. OAuth IDs are
public and may be included in the app; `client_secret`, signing keys, and private credentials must
never be included in the app or this document.

## Giro identifiers

`apps/mobile/app.config.ts` derives the Android package and iOS Bundle ID from
`APP_BUNDLE_IDENTIFIER_BASE` (default `com.pitstoplabs.giroapp`):

| EAS profile | Environment | Android package / iOS Bundle ID |
|---|---|---|
| `development` and `development-simulator` | `development` | `com.pitstoplabs.giroapp.dev` |
| `preview` | `preview` | `com.pitstoplabs.giroapp.preview` |
| `production` | `production` | `com.pitstoplabs.giroapp` |

If `APP_BUNDLE_IDENTIFIER_BASE` changes, recalculate these three identifiers and update the
corresponding OAuth clients before the next build.

## 1. Create clients in Google Auth Platform

Use the Google Cloud project selected for the environment. A project can contain clients for more
than one environment; record which environment each client belongs to.

1. Configure Branding and Audience. While the audience is in testing mode, add all Google accounts
   used for validation as test users.
2. Create a **Web** OAuth client ID. The app uses it when requesting the ID token, and the API uses
   it to validate that token.
3. Create an **Android** OAuth client for every package/signing-certificate combination. Use the
   package from the table above. Get the SHA-1 from the EAS credential that signs that build
   (development, preview, or production); do not use another credential's SHA-1 or download/expose
   the private key.
4. Create an **iOS** OAuth client for each Bundle ID in the table above. The development client
   must match `com.pitstoplabs.giroapp.dev`, including Simulator builds.

Each Android/iOS ID must match the exact identifier and signing configuration of the build being
tested. Do not reuse a native client when the package, Bundle ID, or SHA-1 differs.

## 2. Configure EAS variables

In the `@pitstoplabs/giro` EAS project, open **Environment variables** and add the corresponding
public IDs for each environment:

| Name | Value | Environments |
|---|---|---|
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Web OAuth client ID used by the app | `development`, `preview`, `production` |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | iOS OAuth client ID for that Bundle ID | `development`, `preview`, `production` |

Set these variables to **Plain text**: they are public IDs, not secrets. The
`development-simulator` profile extends `development`, so it uses variables from the EAS
`development` environment. Confirm the values were saved in the EAS project linked to the app and
in the environment selected by the profile; values from another project will not apply to the build.

For local configuration, use the same variables in the untracked `apps/mobile/.env` file. Do not
put `client_secret` in the mobile `.env`, `eas.json`, `app.config.ts`, or source code.

## 3. Configure the API allowlist

In the matching API environment, set `GOOGLE_OAUTH_CLIENT_IDS` to the Web client IDs accepted as
audiences by the ID-token verifier. The variable accepts comma-separated IDs:

```dotenv
GOOGLE_OAUTH_CLIENT_IDS=<WEB_CLIENT_ID_DEVELOPMENT>,<WEB_CLIENT_ID_PREVIEW>
```

Configure production with only IDs authorized for the production API. Do not add the Android client
ID as an audience for convenience: the app requests the ID token with the Web ID, and the API
validates the audience against this allowlist. For local development, set the variable in
`apps/api/.env`; in hosted environments, use the API service's variable manager.

## 4. Check the API URL and build

Each profile must also point to that environment's API through `EXPO_PUBLIC_API_URL`. Profile
values are in `apps/mobile/eas.json`; replace preview and production placeholders with real
addresses before building. `localhost` refers to the development machine only for targets that
share its local network; on a physical device, use a host the device can reach.

Run these commands from `apps/mobile`:

```bash
# Android development
eas build --platform android --profile development

# iOS Simulator development; no Apple Developer account required
eas build --platform ios --profile development-simulator

# Internal builds for preview validation
eas build --platform android --profile preview
eas build --platform ios --profile preview

# Production: only after configuring release endpoints and credentials
eas build --platform android --profile production
eas build --platform ios --profile production
```

`EXPO_PUBLIC_*` values are embedded in the app at build time. After changing an OAuth ID, API URL,
or native configuration, create a new build; an OTA update does not change native configuration or
values already embedded in the binary.

## 5. Validate each environment

- Install the artifact from the correct profile and open the app.
- While Audience is in testing mode, sign in with a Google account listed as a test user.
- Confirm the app sends the ID token to the API and receives a Giro session; also confirm that the
  API accepts that environment's audience.
- If the Google button does not appear, check that the Web and iOS IDs were included in the build.
  If Google authentication opens but the API rejects the token, check `GOOGLE_OAUTH_CLIENT_IDS` on
  the API.
- Before production, configure Branding, Audience, endpoints, and real credentials, and complete
  applicable Google OAuth verification requirements.

Also see the secrets rules in [mobile/secrets.md](./secrets.md), API variables in
[api/secrets.md](../api/secrets.md), and profiles in `apps/mobile/eas.json`.
