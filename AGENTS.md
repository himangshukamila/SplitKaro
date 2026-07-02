AGENTS.md — SplitKaro Project Context
This file is the single source of truth for the entire app. Read this fully before making any changes. Do not assume anything not written here.

IMPLEMENTATION VERIFICATION RULES
"Implemented" means code exists but may not be fully validated.
"Verified" means:
tested on real device
backend + frontend integration confirmed
edge cases handled
Never assume implemented features are fully working unless explicitly marked as verified.
1. APP OVERVIEW
App Name: SplitKaro
Purpose: A shared expense tracking and settlement app for friends/roommates living together. Users create groups, log shared expenses, split costs, and settle dues with proof-based confirmation.
Platform: React Native (mobile — Android & iOS)
Currency: Always INR (₹), no multi-currency support
Language: English only

2. TECH STACK
Layer	Technology
Frontend	React Native using Expo prebuild workflow with native iOS and Android projects
Navigation	React Navigation (stack + tabs)
State Management	Zustand or Context API
Backend	Node.js + Express
Database	MongoDB (Mongoose ODM)
Auth	Phone + OTP using Firebase Authentication only
Push Notifications	Firebase Cloud Messaging (FCM)
Image Storage	Cloudinary
Offline Support	Image upload queued locally, synced when online
3. USER ROLES
Role	Abilities
Admin	Creates group, adds/removes members, all member abilities
Member	Submit expenses, view/pay dues, view other profiles
The person who creates a group is automatically the Admin.
There is only one admin per group (the creator).
Admin CANNOT remove a member who has unpaid dues.
4. AUTHENTICATION FLOW
[Phone Input Screen]
    → User enters phone number (+91)
    → Firebase Authentication sends OTP
    → [OTP Verification Screen]
        → User enters OTP
        → If valid:
            → If new user → [Profile Setup Screen] (name, photo, UPI ID, payment QR)
            → If existing user → [Home Dashboard]
        → If invalid → show inline error, allow retry
        → Resend OTP after 30s countdown
Password Reset: There is no password. Auth is purely OTP-based. "Reset" means re-verify via OTP.

Firebase Authentication handles OTP sending and verification.

Backend endpoint:
POST /api/auth/session → exchange Firebase ID token for app session

5. DATA MODELS
User
{
  "_id": "ObjectId",
  "phone": "+919876543210",
  "name": "Rahul",
  "profilePhoto": "cloudinary_url",
  "upiId": "rahul@upi",
  "paymentQR": "cloudinary_url",
  "groups": ["groupId1", "groupId2"],
  "createdAt": "timestamp"
}
Group
{
  "_id": "ObjectId",
  "name": "Flat 302 Boys",
  "code": "A3X9K2",
  "admin": "userId",
  "members": ["userId1", "userId2", "userId3"],
  "createdAt": "timestamp"
}
Expense
{
  "_id": "ObjectId",
  "groupId": "groupId",
  "paidBy": "userId",
  "amount": 30,
  "description": "Rice",
  "proofImage": "cloudinary_url",
  "splitBetween": ["userId1", "userId2", "userId3"],
  "perPersonShare": 10,
  "createdAt": "timestamp"
}
Due (derived/computed — NOT stored separately)
Dues are calculated from expenses. Do NOT create a separate dues collection.
Net balance between two users = sum of what A owes B minus sum of what B owes A.
Settlement
{
  "_id": "ObjectId",
  "groupId": "groupId",
  "paidBy": "userId (the one who owed)",
  "paidTo": "userId (the one who was owed)",
  "amount": 24,
  "proofImage": "cloudinary_url",
  "note": "Paid via GPay",
  "status": "pending_confirmation | confirmed | disputed",
  "createdAt": "timestamp"
}
Notification
{
  "_id": "ObjectId",
  "recipientId": "userId",
  "type": "expense_added | payment_submitted | payment_confirmed | payment_disputed | member_joined",
  "title": "Rahul added ₹30 for Rice",
  "body": "Your share: ₹6",
  "data": { "groupId": "", "expenseId": "", "settlementId": "" },
  "read": false,
  "createdAt": "timestamp"
}
6. SCREEN MAP & NAVIGATION
Bottom Tab Navigator
├── Tab 1: Home
│   └── Stack:
│       ├── HomeDashboard
│       ├── CreateGroup
│       ├── JoinGroup
│       ├── GroupDetail
│       │   ├── SubmitExpenseModal (bottom sheet)
│       │   ├── ExpenseDetailView
│       │   ├── DuesTab
│       │   │   ├── DueDetailSheet (bottom sheet)
│       │   │   └── PaymentProofUploadSheet (bottom sheet)
│       │   └── GroupSettingsAdmin
│       └── OtherUserProfile
├── Tab 2: Activity
│   └── ActivityNotificationsList
└── Tab 3: Profile
    └── Stack:
        ├── MyProfile
        └── EditProfile
7. COMPLETE FEATURE LOGIC
7A. Group Creation
User taps "Create Group" on Home.
Enters group name.
Backend generates a unique 6-character alphanumeric code (uppercase letters + numbers, e.g., A3X9K2).
Group is created. Creator is auto-added as admin + first member.
Code is displayed with copy + share options.
7B. Join Group
User taps "Join Group" on Home.
Enters the 6-character code.
Backend validates code.
If valid → user is added to group. Notification sent to all existing members: "[Name] joined the group."
If invalid → inline error message.
New members do NOT inherit any old expenses. Their balance starts at ₹0.
7C. Submit Expense
Inside GroupDetail, user taps "Submit Expense."
Bottom sheet opens with:
Amount input (₹ prefix, numeric keyboard)
Description input (text: "Rice, Oil, Soap etc")
Proof image upload (camera or gallery) — required
"Split between" — all group members shown as selectable chips, all selected by default. User can deselect members to exclude them from this expense.
App calculates: perPersonShare = amount / numberOfSelectedMembers
On submit:
Expense saved to DB.
Push notification sent to every selected member EXCEPT the payer.
Notification content: "[Payer] added ₹[amount] for [description]. Your share: ₹[perPersonShare]"
7D. Net Balance Calculation
CRITICAL LOGIC — do not deviate from this.

For any two users A and B within a group:

totalAowesB = sum of (perPersonShare) from all expenses where B paid AND A was in splitBetween
               MINUS
               sum of (amount) from all confirmed settlements where A paid B

totalBowesA = (same logic reversed)

netBalance = totalAowesB - totalBowesA

If netBalance > 0 → A owes B that amount
If netBalance < 0 → B owes A that amount (absolute value)
If netBalance == 0 → settled
This is computed on-the-fly. Do NOT store net balances. Always derive from expenses and settlements.

7E. Dues Tab
Shows the current user's net balance with every other group member.
Each entry: "[Name] — You owe ₹XX" (red) or "[Name] owes you ₹XX" (green).
Tapping an entry opens DueDetailSheet.
7F. Due Detail & Settlement
DueDetailSheet shows:
"You owe [Name] ₹XX"
Breakdown: list of individual expenses contributing to this balance (expense name, date, share amount)
[Name]'s UPI ID (with copy icon)
[Name]'s Payment QR (tappable to enlarge)
CTA: "I have Paid ₹XX"
On tapping "I have Paid":
PaymentProofUploadSheet opens.
User uploads payment screenshot — required.
Optional note field.
On submit:
Settlement created with status pending_confirmation.
Notification sent to the receiver: "[Name] says they paid ₹XX for their dues."
7G. Payment Confirmation (Two-Sided)
Receiver gets notification and opens it.
Sees: payer name, amount, proof image.
Two buttons:
"Confirm Received" → Settlement status changes to confirmed. Due is cleared. Both users see updated balances. Payer gets notification: "[Name] confirmed your payment of ₹XX."
"Dispute" → Settlement status changes to disputed. Payer gets notification: "[Name] disputed your payment. Please recheck." The due remains unpaid.
7H. Member Removal (Admin Only)
Admin goes to GroupSettings.
Sees member list with remove (X) button next to each non-admin member.
On tap:
If member has any unpaid dues (owes or is owed) → show error: "Cannot remove. This member has pending dues."
If member has zero balance → show confirmation dialog → on confirm, member is removed from group.
7I. Leaving a Group
Members CANNOT leave a group voluntarily.
Only the admin can remove them, and only when dues are cleared.
There is no "Leave Group" button anywhere.
8. NOTIFICATION TYPES & TRIGGERS
Event	Recipient	Title	Body
Expense added	All split members except payer	"[Payer] added ₹[amount] for [desc]"	"Your share: ₹[share]"
Payment proof submitted	The person who is owed	"[Payer] says they paid ₹[amount]"	"Tap to confirm or dispute"
Payment confirmed	The payer	"[Receiver] confirmed your payment"	"₹[amount] settled"
Payment disputed	The payer	"[Receiver] disputed your payment"	"Please recheck and try again"
New member joined	All existing group members	"[Name] joined [GroupName]"	""
Member removed	The removed member	"You were removed from [GroupName]"	""
9. API ENDPOINTS STRUCTURE
AUTH
  POST   /api/auth/session         → exchange Firebase ID token for app session

USER
  GET    /api/user/me               → get current user profile
  PUT    /api/user/me               → update profile (name, photo, upiId, qr)
  GET    /api/user/:userId          → get another user's public profile

GROUP
  POST   /api/group/create          → { name }
  POST   /api/group/join            → { code }
  PUT    /api/group/:groupId        → admin renames the group { name }
  GET    /api/group/:groupId        → get group details + members
  DELETE /api/group/:groupId/member/:userId → admin removes member
  GET    /api/group/:groupId/balances → get net balances for current user with all members

EXPENSE
  POST   /api/group/:groupId/expense          → { amount, description, proofImage, splitBetween[] }
  GET    /api/group/:groupId/expenses         → list all expenses in group
  GET    /api/group/:groupId/expense/:expenseId → single expense detail

SETTLEMENT
  POST   /api/group/:groupId/settlement       → { paidTo, amount, proofImage, note }
  PUT    /api/settlement/:settlementId/confirm → receiver confirms
  PUT    /api/settlement/:settlementId/dispute → receiver disputes

NOTIFICATIONS
  GET    /api/notifications                   → list user's notifications
  PUT    /api/notifications/read-all          → mark all as read
10. CLIENT–SERVER RESPONSIBILITY SPLIT
Firebase Authentication is handled on the client.

Backend verifies Firebase ID token.

Client sends ID token to backend.

Backend manages user/session mapping.

Push notifications:

Client obtains Firebase Messaging (FCM) token.
Client sends token to backend.
Backend stores and uses FCM tokens for push delivery via Firebase Admin SDK.
11. RULES — NEVER BREAK THESE
Dues are ALWAYS computed, never stored as a separate record. Derive from expenses and confirmed settlements.
Net balance system. Never show individual expense-level dues to settle. Always show the net amount between two people.
Payment confirmation is TWO-SIDED. Payer submits proof → Receiver confirms or disputes. Only confirmed settlements reduce the balance.
Proof images are REQUIRED for both expense submission and payment claims.
New members start fresh. No backdated expense liability.
Members cannot leave groups. Only admin can remove, and only if balance is zero.
One admin per group — the creator. No admin transfer.
Currency is always ₹. No conversion, no other currency.
Group code is exactly 6 characters, alphanumeric (uppercase + digits), unique across all groups.
Offline: Only image uploads can be queued offline. All other actions require internet.
Push notifications must use Firebase Messaging tokens end-to-end. Do not mix Expo push tokens with Firebase Admin FCM delivery.
12. FILE STRUCTURE (expected)
splitkaro/
├── AGENTS.md                    ← THIS FILE (do not modify)
├── package.json
├── app.json
├── src/
│   ├── navigation/
│   │   ├── RootNavigator.js
│   │   ├── BottomTabNavigator.js
│   │   └── HomeStackNavigator.js
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── PhoneLoginScreen.js
│   │   │   ├── OtpVerificationScreen.js
│   │   │   └── ProfileSetupScreen.js
│   │   ├── home/
│   │   │   ├── HomeDashboard.js
│   │   │   ├── CreateGroupScreen.js
│   │   │   └── JoinGroupScreen.js
│   │   ├── group/
│   │   │   ├── GroupDetailScreen.js
│   │   │   ├── ExpenseDetailScreen.js
│   │   │   └── GroupSettingsScreen.js
│   │   ├── activity/
│   │   │   └── ActivityScreen.js
│   │   └── profile/
│   │       ├── MyProfileScreen.js
│   │       ├── EditProfileScreen.js
│   │       └── OtherUserProfileScreen.js
│   ├── components/
│   │   ├── SubmitExpenseSheet.js
│   │   ├── DueDetailSheet.js
│   │   ├── PaymentProofSheet.js
│   │   ├── PaymentConfirmationSheet.js
│   │   ├── MemberChip.js
│   │   ├── ExpenseCard.js
│   │   ├── DueCard.js
│   │   ├── GroupCard.js
│   │   └── NotificationItem.js
│   ├── services/
│   │   ├── api.js              ← axios instance + interceptors
│   │   ├── authService.js
│   │   ├── groupService.js
│   │   ├── expenseService.js
│   │   ├── settlementService.js
│   │   └── notificationService.js
│   ├── store/
│   │   ├── authStore.js
│   │   ├── groupStore.js
│   │   └── notificationStore.js
│   ├── utils/
│   │   ├── balanceCalculator.js  ← NET BALANCE LOGIC LIVES HERE
│   │   ├── formatCurrency.js
│   │   ├── imageUpload.js
│   │   └── offlineQueue.js
│   └── constants/
│       ├── colors.js
│       ├── typography.js
│       └── config.js
├── server/
│   ├── server.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   ├── groupRoutes.js
│   │   ├── expenseRoutes.js
│   │   ├── settlementRoutes.js
│   │   └── notificationRoutes.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Group.js
│   │   ├── Expense.js
│   │   ├── Settlement.js
│   │   └── Notification.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── groupController.js
│   │   ├── expenseController.js
│   │   ├── settlementController.js
│   │   └── notificationController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── upload.js
│   └── utils/
│       ├── generateCode.js
│       ├── sendNotification.js
│       └── balanceCalculator.js
13. CODING STANDARDS & CONVENTIONS
Naming
Files: PascalCase for screens/components (HomeDashboard.js), camelCase for utils/services (balanceCalculator.js)
Variables/Functions: camelCase (getUserBalance, totalAmount)
Constants: UPPER_SNAKE_CASE (MAX_GROUP_MEMBERS, OTP_LENGTH)
Components: PascalCase (<ExpenseCard />, <DueDetailSheet />)
MongoDB fields: camelCase (paidBy, groupId, splitBetween)
Code Style
Use functional components with hooks. No class components.
Use async/await. No raw .then() chains.
Every API call must be in the /services folder. Screens/components NEVER call axios directly.
Every screen reads data from the store (Zustand). Screens NEVER hold fetched data in local useState — local state is only for form inputs, modals, and UI toggles.
Navigation params: pass only IDs, never full objects. The destination screen fetches its own data using that ID.
Import Order (enforce in every file)
// 1. React & React Native
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

// 2. Third-party libraries
import { useNavigation } from '@react-navigation/native';

// 3. Internal components
import ExpenseCard from '../../components/ExpenseCard';

// 4. Services, stores, utils
import { getGroupExpenses } from '../../services/expenseService';
import useGroupStore from '../../store/groupStore';

// 5. Constants
import { COLORS } from '../../constants/colors';
14. ERROR HANDLING RULES
Frontend (React Native)
Every API call must be wrapped in try-catch.
On error, show a user-friendly toast/snackbar — NEVER show raw error messages or stack traces.
Loading states: every screen that fetches data must show a loading spinner/skeleton until data arrives. Never show a blank screen.
Empty states: every list screen must have an empty state message/illustration when there's no data. Never show a blank list.
Button states: every submit/CTA button must be disabled while its action is in progress to prevent double-tap. Show a small spinner inside the button.
Network failure: show "No internet connection" banner. Do NOT crash or show undefined data.
Error messages to show users (use these exact strings):
NETWORK_ERROR       → "Something went wrong. Check your internet and try again."
INVALID_OTP         → "Invalid OTP. Please check and try again."
OTP_EXPIRED         → "OTP expired. Tap Resend to get a new one."
GROUP_NOT_FOUND     → "No group found with this code. Double check and try again."
ALREADY_IN_GROUP    → "You're already a member of this group."
MEMBER_HAS_DUES     → "Cannot remove. This member has pending dues."
IMAGE_UPLOAD_FAIL   → "Image upload failed. Please try again."
EXPENSE_SUBMIT_FAIL → "Could not add expense. Please try again."
SETTLEMENT_FAIL     → "Could not submit payment. Please try again."
UNAUTHORIZED        → Silently redirect to Phone Login screen. No error message.
Backend (Node.js)
Every controller must have try-catch wrapping the entire function body.
Use a centralized error handler middleware — controllers throw, middleware catches.
Standard error response format (always):
{
  "success": false,
  "error": {
    "code": "MEMBER_HAS_DUES",
    "message": "Cannot remove. This member has pending dues."
  }
}
Standard success response format (always):
{
  "success": true,
  "data": { ... }
}
NEVER send 200 status with an error in the body. Use proper HTTP status codes:
400 = bad input / validation failure
401 = not authenticated
403 = not authorized (e.g., non-admin trying to remove member)
404 = resource not found
409 = conflict (e.g., already in group, duplicate code)
500 = unexpected server error
15. VALIDATION RULES
Frontend (validate BEFORE sending to backend)
Field	Rule
Phone number	Must start with +91, exactly 10 digits after country code
OTP	Exactly 6 digits, numeric only
User name	2-30 characters, no special characters except spaces
UPI ID	Must contain @, e.g., name@upi, max 50 chars
Group name	2-40 characters
Group code input	Exactly 6 characters, alphanumeric only
Expense amount	Must be > 0, max 2 decimal places, max ₹99,99,999
Expense description	1-100 characters
Proof image	Required, max 5MB, jpeg/png only
Payment note	Optional, max 200 characters
Split between	At least 2 members must be selected (including the payer)
Backend (validate AGAIN — never trust frontend)
Same rules as above, enforced server-side.
Additionally: verify the requesting user is actually a member of the group they're acting on.
Admin-only actions: verify the requesting user is the group admin.
Settlement amount: must match the exact net balance between the two users. User cannot overpay or underpay.
16. EDGE CASES — HANDLE THESE EXPLICITLY
Scenario	Expected Behavior
User submits expense with only themselves selected in split	Reject. "Split must include at least 2 members."
User submits expense of ₹0	Reject. "Amount must be greater than ₹0."
User tries to pay a due but net balance is ₹0	Hide the "I have Paid" button. Nothing to pay.
User tries to settle more than they owe	Reject. Settlement amount must equal exact net balance.
Two users submit settlements to each other simultaneously	Process in order received. Second one will likely fail validation because balance changed.
Admin tries to remove themselves	Not allowed. Admin cannot be removed. Hide remove button for admin row.
User opens a group that was deleted	Show "Group not found" screen with a back button.
OTP screen — user taps back then comes forward again	Preserve the phone number. Don't clear the OTP timer if it's still running.
User uploads a 20MB image	Reject on frontend before upload. "Image must be under 5MB."
Expense proof image fails to upload but expense text data succeeds	Do NOT save the expense. Expense without proof is invalid. Rollback and show error.
App is opened from a push notification	Deep link to the correct screen (expense detail, payment confirmation, etc.) based on notification data.
User is in 0 groups	Show empty state on HomeDashboard: "Create or join a group to get started."
Group has only 1 member (admin just created it)	Block expense submission if group has < 2 members. Show: "Add at least one more member to start adding expenses."
Decimal split (₹10 / 3 = ₹3.333...)	Round to 2 decimal places. The payer absorbs the rounding difference (their share = amount - sum of others' shares).
17. STATE MANAGEMENT RULES
What goes in Zustand store (global state):
Current user auth token + profile
List of user's groups (for HomeDashboard)
Currently active group detail + expenses + balances
Notifications list + unread count
What stays in local component state (useState):
Form input values (amount, description, name, etc.)
Modal/sheet open/close state
Loading/submitting booleans
Image preview URI before upload
OTP input values and timer countdown
Data refresh rules:
On app open: Fetch user profile + groups list
On entering a group: Fetch group details + expenses + balances
After submitting expense: Refetch group expenses + balances
After confirming/disputing settlement: Refetch balances
Pull to refresh: Supported on HomeDashboard, GroupDetail expenses list, Dues tab, Activity feed
NEVER cache balances. Always fetch fresh from server when entering dues tab.
18. SECURITY RULES
Auth token (JWT) stored in secure storage (react-native-keychain or expo-secure-store). NEVER in AsyncStorage.
Every protected API request must include Authorization header: Bearer <token>.
Backend middleware validates token on every protected route. If invalid/expired → 401.
User can only access groups they are a member of. Backend must check membership on every group-related request.
User can only submit expenses in groups they belong to.
User can only settle dues where they are one of the two parties.
Only group admin can remove members. Backend must verify admin status.
Proof images: store in Cloudinary using organized folders such as splitkaro/profiles, splitkaro/expenses, and splitkaro/settlements. Store and use the returned secure URLs for reading.
OTP sending is handled by Firebase Authentication; do not reintroduce backend OTP endpoints or duplicate backend OTP rate-limiting assumptions.
Rate limit API: max 100 requests per user per minute.
19. DEPENDENCY RULES
Do NOT install or use:
Redux or Redux Toolkit (use Zustand instead)
Moment.js (use date-fns or dayjs — smaller bundle)
Any CSS-in-JS library like styled-components (use React Native StyleSheet)
Expo modules in a bare React Native project (or vice versa — stay consistent)
Any payment gateway SDK (payments are done outside the app via UPI — we only track proof)
Required dependencies (do not remove):
react-navigation (navigation)
axios (API calls)
zustand (state)
react-native-image-picker or expo-image-picker (photo upload)
@react-native-firebase/messaging (push notifications)
cloudinary (server-side image uploads)
expo-notifications (local notification handling and tap responses)
react-native-keychain or expo-secure-store (token storage)
@gorhom/bottom-sheet (bottom sheets)
react-native-toast-message (toasts/snackbars)
Before adding any new dependency:
Check if the functionality already exists in the current dependencies.
If you must add one, mention it explicitly in your response so I can approve.
NEVER silently add a dependency.
20. DEVELOPMENT ENVIRONMENT RULES
Development builds may use Firebase test phone numbers.
Development-only phone-auth verification bypass is allowed ONLY for testing.
Development behavior must NOT be treated as production behavior.
Native development may depend on Metro during dev builds.
Production assumptions must not rely on Metro, test phone numbers, or bypass logic.
21. GIT & CHANGE RULES
When modifying a file, change ONLY what is necessary. Do not reformat, rearrange imports, or refactor unrelated code.
When adding a new screen, also update the navigator file and the file structure section in this doc.
When adding a new API endpoint, also update section 9 of this doc.
When modifying a data model, also update section 5 of this doc.
NEVER delete or rename an existing file without explicitly telling me first.
Do not modify AGENTS.md unless explicitly instructed, except when updating sections that must remain in sync with approved architectural changes. In those cases, show the exact diff before applying changes.
22. TESTING SCENARIOS
When I ask you to test or verify a feature, walk through these scenarios mentally and confirm each one works:

Auth
Fresh user: phone → OTP → profile setup → home
Returning user: phone → OTP → home (skip profile setup)
Wrong OTP: shows error, allows retry
Resend OTP: works after 30s timer
Group
Create group: generates 6-char code, shows it
Join with valid code: added to group, others notified
Join with invalid code: error shown
Join a group you're already in: "Already a member" error
Expense
Submit with all fields filled: saves, splits correctly, notifications sent
Submit with a member excluded: split adjusts, excluded member gets no notification
Submit with missing proof image: blocked, error shown
Decimal split rounding: verify numbers add up to total
Dues & Settlement
View dues: shows correct net balances per member
Settle a due: proof uploaded, receiver notified
Confirm payment: balance zeroes out
Dispute payment: balance unchanged, payer notified
All settled: shows "All settled!" empty state
Edge Cases
Group with 1 member: can't submit expense
₹0 expense: blocked
20MB image: blocked on frontend
Simultaneous settlements: second one fails gracefully
23. HOW TO USE THIS FILE
When I ask you to:

"Add a feature" → Check sections 7-11 and 15-16 first to see if it conflicts with existing logic. Add it without breaking existing flows.
"Fix a bug" → Refer to section 7 for the correct logic and section 16 for edge cases. Do not guess.
"Create a screen" → Refer to section 6 for where it sits in navigation and section 12 for the file location. Follow section 13 coding standards.
"Modify a model" → Check section 5 for the current schema. Update section 5 in your response if the schema changes.
"Change business logic" → Refer to section 11 (Rules) to make sure the change doesn't break a rule. If it does, flag it before proceeding.
"Add a dependency" → Check section 19 first. Tell me what you want to add and why before installing.
NEVER hallucinate an endpoint, screen, or feature that is not defined here. If something is ambiguous, ASK me instead of assuming.

NEVER silently change an existing behavior to implement a new one. If a new feature conflicts with existing logic, STOP and tell me about the conflict.

24. PROJECT_STATE.md MAINTENANCE RULES
Always read PROJECT_STATE.md before any non-trivial task.
Treat PROJECT_STATE.md as the current implementation snapshot, not as product specification.
If PROJECT_STATE.md conflicts with AGENTS.md, AGENTS.md wins.
When asked to update PROJECT_STATE.md, rewrite it as a compact verified state snapshot.
Keep only these sections:
GOAL
CURRENT STATUS
TECH STACK
DECISIONS MADE
CONSTRAINTS
KNOWN ISSUES / RISKS
NEXT STEP
Only include facts verified from code, config, logs, or explicit user instructions.
Mark uncertain items as needs verification.
Do not include long file inventories, session-only observations, or repeated AGENTS.md rules.
Remove stale or duplicated information when rewriting.
