# Klicky — Creative Services Marketplace

Klicky is a Next.js App Router marketplace for photography, makeup and retouch services. The repository is designed as a single Next.js application and can run in a local demo mode without Firebase credentials. When Firebase environment variables are added, authentication, Firestore records and workspace file storage use the configured Firebase project.

## Stack

- Next.js 14 App Router + TypeScript
- React 18
- Firebase Authentication, Cloud Firestore and Cloud Storage
- Tailwind CSS base utilities + a custom design system in `src/app/globals.css`
- Lucide React icons
- Sharp watermark API
- VietQR image URL generation (`img.vietqr.io`)

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without Firebase credentials the site uses browser-local demo data. Select **Demo khách hàng** or **Demo freelancer** on the sign-in page to exercise the booking and order-management flow. Demo bookings and profile session are stored in browser local storage. Demo image uploads use temporary object URLs, so those local preview URLs are not durable after a browser refresh.

## Configure Firebase

1. Create or select a Firebase project and register a Web App.
2. Copy `.env.example` to `.env.local` and fill in the Firebase Web App values.
3. In Firebase Authentication, enable **Email/Password** and **Google** providers. Add your local and production domains to Authorized domains.
4. Create a Cloud Firestore database and a Storage bucket.
5. Apply the rules in `firebase/firestore.rules` and `firebase/storage.rules` (or deploy them with the Firebase CLI): `firebase deploy --only firestore:rules,storage`.
6. Sign in with the administrator account below, then create freelancer accounts from `/admin`. During development, freelancers can sign in immediately without email verification. Client accounts still require verification.

```bash
cp .env.example .env.local
npm run dev
```

Firebase Web App API keys are designed to be present in client applications. Access control must come from Authentication and Security Rules, not from hiding the client key. Do not put service-account JSON or private credentials in `NEXT_PUBLIC_*` variables or commit them to Git.

### Firestore collections

| Collection             | Purpose                                                             |
| ---------------------- | ------------------------------------------------------------------- |
| `users/{uid}`          | Client and freelancer account profile                               |
| `artists/{uid}`        | Public creator profile, styles, services, packages and availability |
| `bookings/{bookingId}` | Booking, payment state and workspace metadata                       |
| `reviews/{reviewId}`   | Public service reviews                                              |

The app reads creator profiles from `artists`. In demo mode it falls back to the sample records in `src/lib/seedData.ts`. In a Firebase-backed deployment, the configured administrator creates freelancer accounts and initial portfolio profiles at `/admin`; freelancers then maintain their public profile, service packages, add-ons and portfolio from `/studio`.

### Klicky AI

Add the Google AI Studio key to `.env.local` and to the deployment environment as `GEMINI_API_KEY` (server-side only). Klicky AI uses Gemini `gemini-3.5-flash-lite` and reads public freelancer profiles from the Firestore `artists` collection when answering. Signed-in users' AI conversations are stored in `users/{uid}/aiChats/main/messages`; guests can chat, but their messages are not saved to Firestore. Deploy the Firestore rules after updating them so users can access only their own AI history.

```dotenv
GEMINI_API_KEY=your_google_ai_studio_key
```

### Roles and freelancer administration

- Administrator emails are listed in `src/lib/roles.ts` (`ADMIN_EMAILS`) and in `firebase/firestore.rules` (`isAdmin()`). Add each admin email to both lists, then deploy the Firestore rules. Sign in with a verified Firebase Authentication account to access `/admin`.
- Public sign-up creates **client** accounts only. Freelancer (`ARTIST`) roles and profile documents can only be provisioned by the administrator.
- The admin form creates a Firebase Auth email/password account, writes its user and artist profiles, and sends an email-verification link. Freelancers must verify the email before signing in.
- Firestore and Storage rules allow unverified freelancer access for development, while client booking actions and admin access require verified email. Deploy both updated rule files after changing them; hiding the admin page in the UI is not a security boundary.
- Existing self-registered `ARTIST` profiles from an earlier deployment should be reviewed and migrated before applying the new role restrictions.

## VietQR configuration

Set these server-side environment variables before accepting real bookings:

```dotenv
VIETQR_BANK_ID=MB
VIETQR_ACCOUNT_NO=YOUR_REAL_ACCOUNT_NUMBER
VIETQR_ACCOUNT_NAME=YOUR_ACCOUNT_NAME
NEXT_PUBLIC_VIETQR_BANK_LABEL=MB Bank
```

The app creates a dynamic QR image URL through `https://img.vietqr.io/image/...` with the deposit or balance amount and an order reference. Do not use the placeholder account number from a development specification. Verify the generated account name and QR payload with your bank before production.

## Freelancer applications

The public `/freelancer` page collects a freelancer profile and emails submissions to the addresses in `ADMIN_EMAILS` using Resend. Configure these server-side environment variables in `.env.local` and in the deployment environment. The sender address/domain must be verified with Resend.

```dotenv
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=Klicky <applications@your-verified-domain.com>
```

The API key must never use a `NEXT_PUBLIC_` prefix. Without these values, the application form returns a configuration error and does not report a submission as sent.

## ImageKit uploads

Avatar, cover and portfolio image fields upload directly through the server to ImageKit and show the resulting image URL as soon as the upload completes. Add these server-side values to `.env.local` and the deployment environment:

```dotenv
IMAGEKIT_PRIVATE_KEY=your_rotated_private_key
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_imagekit_id
```

The upload API requires a valid Firebase sign-in token and accepts JPG, PNG, WEBP, AVIF or GIF files up to 10 MB. The private key is used only by the server; do not put it in a `NEXT_PUBLIC_*` variable or commit it. The ImageKit public key is not needed for this server-to-server upload flow. Rotate any private key shared in chat or another public place before configuring production.

**Payment confirmation is intentionally manual.** Clicking the payment-notification button records `DEPOSIT_REPORTED` or `BALANCE_REPORTED`; it does not verify a bank transfer. The freelancer must reconcile the actual incoming transaction and then confirm the payment in the dashboard. A production payment integration should verify bank webhooks or a trusted payment-provider callback on the server before setting a paid state.

## Digital Workspace

- Clients upload original images into `workspaces/{bookingId}/raw/` and add retouch notes.
- Freelancers upload finished images into `workspaces/{bookingId}/final/`.
- `/api/watermark` creates JPEG preview copies with a repeated `KLICKY PREVIEW` watermark in `workspaces/{bookingId}/preview/`.
- Final originals are shown as downloadable only after the order reaches `COMPLETED`.

The watermark route runs on the Node.js runtime and uses Sharp. Vercel deployments should use a Node.js serverless runtime and respect the configured upload-size limits.

## Deploy to Vercel

1. Push the repository to GitHub.
2. Import the repository in Vercel.
3. Add the Firebase and VietQR variables in Vercel Project Settings → Environment Variables.
4. Deploy. The default build command is `npm run build`.
5. Add the Vercel domain to Firebase Authentication's Authorized domains.
6. Deploy the Firebase rules and verify a complete booking, upload, preview and delivery cycle with test accounts.

## Routes

| Route                         | Purpose                                                        |
| ----------------------------- | -------------------------------------------------------------- |
| `/`                           | Marketplace landing page                                       |
| `/explore`                    | Freelancer discovery and filters                               |
| `/freelancer`                 | Freelancer profile application form                            |
| `/artist/[slug]`              | Creator profile, portfolio, packages and before/after preview  |
| `/login`                      | Email/password and Google sign-in; demo entry points           |
| `/onboarding`                 | Phone, location and account role                               |
| `/booking/[artistId]`         | Package selection, booking details and 30% deposit QR          |
| `/dashboard`                  | Client or freelancer booking management                        |
| `/studio`                     | Freelancer profile, services and package editor                |
| `/workspace/[bookingId]`      | Original upload, retouch notes, preview and final delivery     |
| `/api/vietqr`                 | Validates payment amount and returns a VietQR image URL        |
| `/api/freelancer-application` | Validates and emails freelancer applications                   |
| `/api/watermark`              | Creates a watermarked preview image                            |
| `/api/imagekit-upload`        | Authenticates and uploads profile/portfolio images to ImageKit |

## Important production work

Before accepting real money or customer images, complete these operational requirements:

- Seed and review actual freelancer profiles, package prices, calendars and bank account details.
- Add server-side validation for booking ownership, price snapshots, booking-slot conflicts and all payment-state transitions. The starter client-side flow is not a substitute for a trusted payment backend.
- Integrate a trusted bank/payment-provider webhook to verify transfers; do not rely on user-submitted payment notifications.
- Add rate limiting, abuse controls, image retention/deletion policies, customer support and privacy/terms pages.
- Review Firebase Rules against your final role model and test them with the Firebase Emulator Suite.

This repository is a working project foundation and demo marketplace, not a claim of PCI/payment-provider certification or an audited production security review.

## Authentication troubleshooting

- After Google sign-in, Klicky reads `users/{Firebase Auth UID}`. The Firestore document ID must be exactly the UID shown in **Firebase Console → Authentication → Users**.
- The signed-in user must be allowed to read their own `users/{uid}` document. Publish the repository's `firebase/firestore.rules` in **Firestore Database → Rules**. The rule for this collection permits `get` only when `request.auth.uid == userId`.
- A profile with `isProfileCompleted: true` is routed to `/explore` for clients or `/dashboard` for artists. Incomplete profiles are routed to `/onboarding`.
- The auth-state listener now catches Firestore profile-loading failures and always clears its loading state. The login page also displays a more specific error for common Firestore and authorized-domain failures.
- `Cross-Origin-Opener-Policy` messages around `signInWithPopup` can be browser diagnostics rather than a failed sign-in. Verify whether the user appears in Firebase Authentication before treating the warning as the root cause.
- `net::ERR_BLOCKED_BY_CLIENT` commonly points to a browser extension or privacy filter. Test once in a clean browser profile with extensions disabled. Do not loosen Firestore Rules to work around a client-side blocker.
