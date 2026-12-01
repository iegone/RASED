# Smart Bus reference analysis

This document records the product and technical findings used to rebuild Smart Bus as an Expo/React Native application. It intentionally excludes credentials, access tokens, and embedded service keys.

## Reference artifacts

- `reference/base.apk`: Google Play base split only. It does not contain the native Flutter application library.
- `reference/smartbus-huawei.apk`: complete APK downloaded from the official Huawei AppGallery listing.
- 19 screenshots in `reference/`: parent-facing screens and flows.

Complete APK SHA-256:

```text
db2790e61e0836ddb87d94b7825d918353b487014c6212c35ca09b2baffdfd73
```

The complete APK contains Flutter application binaries for `arm64-v8a`, `armeabi-v7a`, and `x86_64`.

## Product roles

The application binary contains three connected roles:

1. Parent
2. Supervisor
3. School administration

The current Expo prototype focuses on the parent experience, but the data model and backend design should allow the other roles to be added without redesigning the core trip model.

## Parent experience

- Sign in, account activation checks, password change, and account deactivation.
- Home dashboard for school, children, active bus, and saved home location.
- Live trip tracking with bus, school, and home markers.
- Go and return trip states.
- Child boarding and drop-off notifications.
- Absence records and absence history.
- Pickup/drop-off permissions and permission history.
- Per-child schedules and trip history.
- Bus and supervisor details with direct calling.
- Conversations with supervisors and school staff.
- Arabic, English, and French languages.
- Profile image, phone number, card management, support, and logout.

## Supervisor experience found in the binary

- Start, finish, and cancel trips.
- Separate regular and one-way trip starts.
- Update child ordering and route progress.
- Mark child boarding, drop-off, and absence.
- Notify parents when the vehicle is near or has arrived.
- Publish the vehicle's last location.
- View and update supervisor schedules.
- Scan supervisor/driver QR codes.
- Read NFC cards continuously during a trip.

## School experience found in the binary

- Manage groups, vehicles, parents, and children.
- View current and historical trips.
- Review and approve child permissions.
- Record classroom attendance.
- Manage QR activation and timing.
- Mark whether a child arrives with a parent or supervisor.

## Backend shape

The production REST API is hosted under:

```text
https://smartbus.om/api/mobile/
```

The discovered controllers are:

- `login`: authentication, user lookup, password changes, device tokens, and active-user checks.
- `Parent`: children, trips, active vehicle, absences, permissions, schedules, profile, images, and transport fees.
- `Supervisor`: trips, vehicle state, child boarding/drop-off/absence, location, schedules, and ordering.
- `School`: groups, vehicles, children, parents, trips, permissions, and QR timing.
- `StudentAttendance`: classrooms, attendance details, and attendance recording.
- `RfidMapping`: NFC/RFID card lookup and card-to-student mapping.

Chat uses separate room/message resources:

```text
/chat/rooms
/chat/messages
/chat/user_room
```

Firebase is used for realtime data, storage, remote configuration, and push notifications. Huawei Push is also present for Huawei devices.

## Native capabilities

- Foreground and background location tracking
- Geofencing and boot recovery
- Exact alarms and local notifications
- Firebase Cloud Messaging and Huawei Push
- Google Maps and directions
- NFC/RFID reading and programming
- QR/barcode scanning
- Camera and image selection
- Secure local storage and SQLite
- Audio alerts and spoken trip events
- Phone calling and WhatsApp support
- Battery optimization and physical-activity permission handling

These capabilities mean the final application will require an Expo development build/EAS build; Expo Go alone will not cover the complete feature set.

## Core domain model for the rebuild

- `User`: role, school, profile, locale, device tokens, and activation state.
- `Child`: parent, school, group, photo, home location, card/QR identifiers, and schedules.
- `Vehicle`: school, plate, active supervisor, route, and latest location.
- `Trip`: direction, status, supervisor, vehicle, group, start/end times, and ordered stops.
- `TripChild`: trip state per child, boarding/drop-off timestamps, absence, and permissions.
- `Permission`: child, type, date/time range, approval status, and notes.
- `Absence`: child, trip/date scope, source, and status.
- `Conversation`, `Room`, and `Message`: role-aware chat.
- `Attendance`: classroom, child, date, status, and recorder.
- `CardMapping`: NFC UID or QR code mapped to a child.

## Recommended delivery phases

1. Parent UI and navigation matching the screenshots.
2. Authentication and a typed API client with mock/production adapters.
3. Children, school, bus, trips, absence, and permission flows.
4. Live tracking, push notifications, and background location.
5. Chat and media uploads.
6. Supervisor trip operation, NFC, and QR scanning.
7. School management and attendance.
8. Security review, offline recovery, analytics, and store release preparation.

## Security note

The reference binary contains embedded third-party configuration values. They must not be copied into the rebuild. New restricted credentials, separate Firebase projects, server-side secrets, and environment-specific configuration are required.
