PROJECT STATE
GOAL
Maintain and complete the current SplitKaro implementation toward the AGENTS.md-defined app behavior, with working native development builds, Firebase phone authentication, Cloudinary-backed image uploads, and server-backed group, expense, settlement, and notification flows.

CURRENT STATUS
Expo prebuild React Native app is present with both iOS and Android native projects.
Frontend implementation for auth, home, group, activity, and profile flows is present.
Zustand-based auth, group, notification, and theme state is present.
Express backend, routes, controllers, and Mongoose models are present.
Backend image upload endpoint and Cloudinary upload utility are present.
Firebase phone-auth client code exists for native and web paths.
A development-only native phone-auth verification bypass is implemented for test-number flows.
iOS Firebase config file is present and referenced from app.json.
Android Firebase config file is present and referenced from app.json.
Android google-services.json has been refreshed after Firebase SHA fingerprint registration.
Current configured iOS bundle identifier is com.fourbrains.splitkaro.
Current configured Android package is com.splitkaro.app.
iOS development build has run successfully on a physical device under current dev setup; requires re-verification if environment changes.
Android Firebase test phone-number login was exercised on the emulator and reached both returning-user home flow and fresh-start phone login flow.
Backend and frontend integration is partially implemented; full end-to-end validation is pending.
Notification persistence and server-side notification send hooks exist.
Client push-token registration has been changed from Expo push tokens to native Firebase Messaging tokens in code.
End-to-end verification of core user flows (auth, group, expense, settlement, notifications) is incomplete.
TECH STACK
React Native with Expo prebuild workflow
React Navigation
Zustand
Node.js + Express
MongoDB + Mongoose
Cloudinary
Firebase client SDKs
Firebase Admin SDK
Axios
Firebase Cloud Messaging (FCM) for push delivery
@react-native-firebase/messaging for device token registration
Expo Notifications for local handling/UI only
DECISIONS MADE
AGENTS.md is the source of truth for product and business rules.
Cloudinary is the current image storage solution reflected in both the backend upload flow and AGENTS.md.
iOS development is currently aligned to bundle identifier com.fourbrains.splitkaro.
Android development is currently aligned to package com.splitkaro.app.
iOS Firebase configuration is sourced from GoogleService-Info.plist at the project root.
Android Firebase configuration is sourced from google-services.json at the project root.
Native iPhone development currently depends on Metro over LAN for dev builds.
Development-only native phone-auth app verification bypass is enabled in code.
Push notifications are intended to use Firebase Cloud Messaging tokens end to end.
Expo Notifications remains in use only for local notification presentation/tap handling, not as the push-token source.
CONSTRAINTS
Keep native bundle/package identifiers aligned with Firebase app registrations.
AGENTS.md overrides this file in case of conflict.
Current push implementation must be treated as incomplete until the new Firebase Messaging token flow and device delivery are verified end to end.
Phone OTP is the only authentication method.
Image uploads must remain aligned with the Cloudinary-based architecture now defined in AGENTS.md.
Dues must be computed, not stored separately.
Native builds are required for reliable Firebase auth and push notification testing.
KNOWN ISSUES / RISKS
Full push notification delivery on real devices needs verification.
The FCM token migration was changed in code, but the final Android build verification after dependency refresh still needs confirmation.
iOS APNs and physical-device push behavior needs verification.
Exact compliance of current backend validation and response behavior with AGENTS.md requirements needs verification.
Native iPhone development currently depends on Metro being available over LAN; behavior without Metro is not a valid dev-build assumption.
NEXT STEP
Complete Android build verification after the Firebase Messaging dependency change.
Verify that a logged-in user receives and saves a real FCM token through /api/user/fcm-token.
Run end-to-end notification checks with Firebase test users, then verify on physical devices.