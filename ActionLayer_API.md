# ActionLayer — API Documentation

> **Base URL:** `https://api.actionlayer.app/api/v1`
> **Authentication:** Bearer token in `Authorization` header
> **Content-Type:** `application/json`

---

## Global Rules

- All endpoints require authentication via JWT Bearer token **except** `POST /customer/auth/register`, `POST /customer/auth/login`, `POST /customer/auth/refresh`, `POST /shortlinks`, `GET /shortlinks/:code`, and `GET /shortlinks/:code/redirect`
- Every query is scoped to the authenticated user — a user can never access another user's data
- Before any PATCH or DELETE — ownership is verified at the service layer, returns `403` if mismatch
- All timestamps are ISO 8601 UTC strings
- All IDs are cuid strings

---

## Response Format

```json
// Success
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": { ... }
}

// Error
{
  "statusCode": 400,
  "message": "Descriptive error message",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "error": "Bad Request"
}
```

---

---

# 1. AUTH

---

### POST /customer/auth/register
**Description:** Create a new customer account with name, email, and password. Password is hashed with bcrypt (12 salt rounds) before storage. Returns access and refresh JWTs and also sets HttpOnly auth cookies.

**Auth required:** No

**Request body:**
```json
{
  "email": "rohan@example.com",
  "password": "securepassword123",
  "name": "Rohan Sharma"
}
```

**Response `201`:**
```json
{
  "statusCode": 201,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiJ9..."
  }
}
```

**Errors:** `409` email already in use — `400` validation failed

---

### POST /customer/auth/login
**Description:** Authenticate with email and password. Verifies bcrypt hash and returns access + refresh tokens. Refresh token is 7 day expiry and is also set as HttpOnly cookie.

**Auth required:** No

**Request body:**
```json
{
  "email": "rohan@example.com",
  "password": "securepassword123"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiJ9..."
  }
}
```

**Errors:** `401` invalid credentials — `400` validation failed

---

### POST /customer/auth/refresh
**Description:** Refresh tokens using the customer refresh cookie. Returns a new access+refresh token pair and re-sets HttpOnly auth cookies.

**Auth required:** No (refresh cookie required)

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiJ9..."
  }
}
```

**Errors:** `401` missing/invalid/expired refresh cookie

---

### GET /customer/auth/me
**Description:** Get the currently authenticated user's profile using the JWT token. Used on app launch to verify the session is still valid and load user data.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "id": "clx123abc",
    "name": "Rohan Sharma",
    "email": "rohan@example.com",
    "role": "CONSUMER",
    "createdAt": "2026-04-24T10:00:00Z",
    "updatedAt": "2026-04-24T10:00:00Z"
  }
}
```

**Errors:** `401` invalid or expired token

---

### PATCH /customer/auth/me
**Description:** Update the current user's name or email. Email change checks for uniqueness before saving. Partial updates supported — only send the fields you want to change.

**Auth required:** Yes

**Request body:**
```json
{
  "name": "Rohan S",
  "email": "rohan.new@example.com"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T11:00:00.000Z",
  "data": {
    "id": "clx123abc",
    "name": "Rohan S",
    "email": "rohan.new@example.com",
    "role": "CONSUMER",
    "updatedAt": "2026-04-24T11:00:00Z"
  }
}
```

**Errors:** `409` email already in use — `400` validation failed

---

### PATCH /customer/auth/me/password
**Description:** Change the current user's password. Requires the current password for verification before updating. New password is hashed with bcrypt before storage.

**Auth required:** Yes

**Request body:**
```json
{
  "currentPassword": "securepassword123",
  "newPassword": "evenmoresecure456"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Password updated successfully"
}
```

**Errors:** `401` current password incorrect — `400` validation failed

---

### DELETE /customer/auth/me
**Description:** Permanently delete the current user's account. Cascades deletion of all saved items, plans, plan days, and plan steps. User-owned short links are soft-deleted before account deletion (`deletedAt` set).

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Account deleted successfully"
}
```

**Errors:** `401` unauthorized

---

---

# 2. SAVED ITEMS

---

### POST /items
**Description:** Save a new URL to the user's library. The item is saved instantly to the database with `isProcessed: false`. A BullMQ background job is then queued to fetch metadata (title, description, thumbnail) and run Gemini content type detection. The app should poll `GET /items/:id` or listen via WebSocket for the `isProcessed` flag to update the card UI.

**Auth required:** Yes

**Request body:**
```json
{
  "originalUrl": "https://www.youtube.com/watch?v=abc123",
  "source": "share_sheet",
  "category": "Coding"
}
```

**Response `201`:**
```json
{
  "statusCode": 201,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "id": "clx456def",
    "userId": "clx123abc",
    "originalUrl": "https://www.youtube.com/watch?v=abc123",
    "title": null,
    "description": null,
    "thumbnailUrl": null,
    "contentType": "BOOKMARK",
    "source": "share_sheet",
    "shortLinkCode": null,
    "category": "Coding",
    "isFavorite": false,
    "status": "UNREAD",
    "isProcessed": false,
    "processingStatus": "QUEUED",
    "processingError": null,
    "remindAt": null,
    "plan": null,
    "isPlanRequired": null,
    "createdAt": "2026-04-24T10:00:00Z",
    "updatedAt": "2026-04-24T10:00:00Z"
  }
}
```

**Errors:** `400` invalid URL or validation failed

---

### POST /items/from-shortlink
**Description:** Save an item that originated from an ActionLayer short link tap. Looks up the short link by code, copies all already-fetched metadata (title, description, thumbnail, contentType) directly into the new SavedItem. Sets `isProcessed: true` immediately — no background processing needed. Increments `tapCount` on the ShortLink record.

**Auth required:** Yes

**Request body:**
```json
{
  "code": "abc123"
}
```

**Response `201`:**
```json
{
  "statusCode": 201,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "id": "clx789ghi",
    "originalUrl": "https://www.youtube.com/watch?v=xyz",
    "title": "How to Build a REST API in NestJS",
    "description": "Full tutorial covering controllers, services...",
    "thumbnailUrl": "https://img.youtube.com/vi/xyz/hq720.jpg",
    "contentType": "VIDEO",
    "source": "deep_link",
    "shortLinkCode": "abc123",
    "isProcessed": true,
    "processingStatus": "COMPLETED",
    "status": "UNREAD",
    "isPlanRequired": true,
    "createdAt": "2026-04-24T10:00:00Z"
  }
}
```

**Errors:** `404` short link code not found — `400` validation failed

---

### GET /items
**Description:** Get all saved items for the current user. Supports filtering, sorting, and pagination via query parameters. Returns items without nested plan by default — use `GET /items/:id` for full plan data.

**Auth required:** Yes

**Query params:**

| Param | Type | Description |
|---|---|---|
| `status` | string | Filter by status: `UNREAD`, `IN_PROGRESS`, `COMPLETED`, `ARCHIVED` |
| `contentType` | string | Filter by type: `ARTICLE`, `VIDEO`, `PLAYLIST`, `PDF`, `AUDIO`, `BOOKMARK` |
| `category` | string | Filter by category string |
| `isFavorite` | boolean | Filter favorites only — pass `true` |
| `hasPlan` | boolean | Filter items that have a plan — pass `true` |
| `search` | string | Full-text search across title and description |
| `sortBy` | string | `createdAt` (default) or `updatedAt` |
| `order` | string | `desc` (default) or `asc` |
| `page` | number | Page number, default `1` |
| `limit` | number | Items per page, default `20`, max `50` |

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "items": [ { "id": "...", "title": "...", "contentType": "VIDEO", "status": "UNREAD", "isProcessed": true, "isFavorite": false, "category": "Coding", "createdAt": "..." } ],
    "total": 47,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

---

### GET /items/:id
**Description:** Get a single saved item by ID. Returns the full item object including nested plan with all days and steps if a plan exists. This is the endpoint used to load the item detail screen and the execution view.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "id": "clx456def",
    "originalUrl": "https://youtube.com/watch?v=abc123",
    "title": "NestJS Full Tutorial",
    "description": "Complete guide to building APIs...",
    "thumbnailUrl": "https://...",
    "contentType": "VIDEO",
    "status": "IN_PROGRESS",
    "isProcessed": true,
    "processingStatus": "COMPLETED",
    "processingError": null,
    "isFavorite": false,
    "category": "Coding",
    "remindAt": null,
    "isPlanRequired": true,
    "plan": {
      "id": "clxplanid",
      "planTitle": "Master NestJS in 7 Days",
      "status": "IN_PROGRESS",
      "targetDays": 7,
      "dailyMinutes": 30,
      "completionMilestone": "Build a fully working REST API",
      "days": [
        {
          "id": "clxday1",
          "dayNumber": 1,
          "title": "Getting Started",
          "isCompleted": true,
          "steps": [
            {
              "id": "clxstep1",
              "title": "Watch introduction section",
              "description": "Covers project setup and core concepts",
              "estimatedMinutes": 15,
              "isCompleted": true,
              "completedAt": "2026-04-20T09:00:00Z",
              "userNote": null
            }
          ]
        }
      ]
    },
    "createdAt": "2026-04-18T10:00:00Z"
  }
}
```

**Errors:** `404` item not found — `403` item belongs to another user

---

### PATCH /items/:id/status
**Description:** Manually update the status of a saved item. Used when user marks an item complete from the library without a plan, or manually archives an item.

**Auth required:** Yes

**Request body:**
```json
{
  "status": "COMPLETED"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T12:00:00.000Z",
  "data": {
    "id": "clx456def",
    "status": "COMPLETED",
    "updatedAt": "2026-04-24T12:00:00Z"
  }
}
```

**Errors:** `400` invalid status value — `404` not found — `403` not owner

---

### PATCH /items/:id/favorite
**Description:** Toggle the `isFavorite` boolean on a saved item. If currently true it becomes false, if false it becomes true. No request body needed.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T12:00:00.000Z",
  "data": {
    "id": "clx456def",
    "isFavorite": true,
    "updatedAt": "2026-04-24T12:00:00Z"
  }
}
```

**Errors:** `404` not found — `403` not owner

---

### PATCH /items/:id/category
**Description:** Set or clear the category label on a saved item. Pass `null` to remove the category. Category is a free-text string — no validation against a fixed list.

**Auth required:** Yes

**Request body:**
```json
{
  "category": "Fitness"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T12:00:00.000Z",
  "data": {
    "id": "clx456def",
    "category": "Fitness",
    "updatedAt": "2026-04-24T12:00:00Z"
  }
}
```

**Errors:** `404` not found — `403` not owner

---

### PATCH /items/:id/reminder
**Description:** Set or clear the `remindAt` DateTime on a saved item. When set, schedules a BullMQ job to deliver a push notification at the specified time. When cleared (pass `null`), cancels any existing scheduled notification job for this item.

**Auth required:** Yes

**Request body:**
```json
{
  "remindAt": "2026-04-28T09:00:00Z"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T12:00:00.000Z",
  "data": {
    "id": "clx456def",
    "remindAt": "2026-04-28T09:00:00Z",
    "updatedAt": "2026-04-24T12:00:00Z"
  }
}
```

**Errors:** `400` invalid datetime — `404` not found — `403` not owner

---

### DELETE /items/:id
**Description:** Permanently delete a saved item. Cascades deletion of any associated plan, plan days, and plan steps via Prisma `onDelete: Cascade`. This action is irreversible.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Item deleted successfully"
}
```

**Errors:** `404` not found — `403` not owner

---

### GET /items/categories
**Description:** Get all unique category strings that the current user has assigned across their saved items. Used by the app to populate category filter chips and autocomplete suggestions when assigning a category to a new item.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T12:00:00.000Z",
  "data": {
    "categories": ["Coding", "Fitness", "Business", "Design"]
  }
}
```

---

---

# 3. PLANS

---

### POST /plans/preview
**Description:** Generate a plan preview using Gemini. Accepts the saved item ID and user inputs from the pre-plan question flow. Calls Gemini 2.5 Flash with a structured prompt including content metadata and user answers. Returns the full generated plan JSON. Does NOT write anything to the database — this is a preview only. The client holds the result in memory until the user confirms or regenerates.

**Auth required:** Yes

**Request body:**
```json
{
  "savedItemId": "clx456def",
  "userGoal": "Build my first NestJS REST API",
  "targetDays": 7,
  "dailyMinutes": 30,
  "experienceLevel": "Beginner",
  "extraContext": "Skip paid tools, weekdays only"
}
```

**Response `200`:**
```json
{
  "data": {
    "planTitle": "Master NestJS in 7 Days",
    "completionMilestone": "A fully working REST API with auth, CRUD, and database integration",
    "totalDays": 7,
    "estimatedMinutesPerDay": 30,
    "days": [
      {
        "dayNumber": 1,
        "title": "Getting Started with NestJS",
        "steps": [
          {
            "title": "Watch the intro section",
            "description": "Covers what NestJS is, why it exists, and core concepts like modules and decorators",
            "estimatedMinutes": 15
          },
          {
            "title": "Set up your local project",
            "description": "Install Node.js, NestJS CLI, and scaffold your first project",
            "estimatedMinutes": 15
          }
        ]
      }
    ]
  }
}
```

**Errors:** `404` saved item not found — `403` not owner — `502` Gemini API error

---

### POST /plans/preview/regenerate
**Description:** Regenerate a plan preview with optional user feedback. Accepts the same inputs as the preview endpoint plus the previous plan JSON and an optional feedback string. Passes both to Gemini so it can improve rather than start from scratch. Returns a new plan JSON. Does NOT write to the database. Maximum 3 calls tracked client-side — backend does not enforce the limit in V1.

**Auth required:** Yes

**Request body:**
```json
{
  "savedItemId": "clx456def",
  "userGoal": "Build my first NestJS REST API",
  "targetDays": 7,
  "dailyMinutes": 30,
  "experienceLevel": "Beginner",
  "extraContext": "Skip paid tools, weekdays only",
  "previousPlan": { "planTitle": "...", "days": [ "..." ] },
  "userFeedback": "Too many steps per day, make it simpler"
}
```

**Response `200`:** Same shape as `POST /plans/preview`

**Errors:** `404` saved item not found — `403` not owner — `502` Gemini API error

---

### POST /plans
**Description:** Save a confirmed plan to the database. Accepts the saved item ID and the full plan JSON returned from the preview endpoint. Creates one Plan record, multiple PlanDay records, and multiple PlanStep records all in a single Prisma transaction. If a plan already exists for the same saved item, the backend replaces it atomically. Updates the SavedItem status to `IN_PROGRESS`. Returns the full saved plan with all days and steps.

**Auth required:** Yes

**Request body:**
```json
{
  "savedItemId": "clx456def",
  "userGoal": "Build my first NestJS REST API",
  "targetDays": 7,
  "dailyMinutes": 30,
  "experienceLevel": "Beginner",
  "extraContext": "Skip paid tools, weekdays only",
  "plan": {
    "planTitle": "Master NestJS in 7 Days",
    "completionMilestone": "A fully working REST API",
    "days": [
      {
        "dayNumber": 1,
        "title": "Getting Started",
        "steps": [
          { "title": "Watch intro", "description": "...", "estimatedMinutes": 15 }
        ]
      }
    ]
  }
}
```

**Response `201`:**
```json
{
  "statusCode": 201,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "id": "clxplanid",
    "savedItemId": "clx456def",
    "planTitle": "Master NestJS in 7 Days",
    "status": "NOT_STARTED",
    "days": [ { "id": "clxday1", "dayNumber": 1, "steps": [ "..." ] } ],
    "createdAt": "2026-04-24T10:00:00Z"
  }
}
```

**Errors:** `404` saved item not found — `400` invalid plan structure

---

### GET /plans/:id
**Description:** Get a full plan by ID including all nested days and steps with their completion states. Used to load the execution view screen.

**Auth required:** Yes

**Response `200`:** Full plan object with nested days and steps — same shape as the plan object in `GET /items/:id`

**Errors:** `404` not found — `403` not owner

---

### PATCH /plans/:id/status
**Description:** Manually update a plan's status. Used for pausing an active plan or resuming/restarting a plan. Only `PAUSED` and `IN_PROGRESS` are accepted. Completed plans can be restarted by setting status back to `IN_PROGRESS`.

**Auth required:** Yes

**Request body:**
```json
{
  "status": "PAUSED"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T12:00:00.000Z",
  "data": {
    "id": "clxplanid",
    "status": "PAUSED",
    "updatedAt": "2026-04-24T12:00:00Z"
  }
}
```

**Errors:** `400` invalid status (including `COMPLETED -> PAUSED`) — `404` not found

---

### DELETE /plans/:id
**Description:** Delete a plan and all its days and steps. The parent SavedItem is not deleted — it remains in the library with its status reset to `UNREAD`. Used when user wants to start fresh with a new plan on the same item.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Plan deleted successfully"
}
```

**Errors:** `404` not found

---

---

# 4. PLAN STEPS

---

### PATCH /steps/:id/complete
**Description:** Mark a plan step as complete. Sets `isCompleted: true` and `completedAt` to current timestamp. After marking, checks if all steps in the parent PlanDay are complete — if yes, marks that PlanDay as complete. Then checks if all PlanDays are complete — if yes, marks the Plan status as `COMPLETED` and updates the parent SavedItem status to `COMPLETED`.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T09:30:00.000Z",
  "data": {
    "step": { "id": "clxstep1", "isCompleted": true, "completedAt": "2026-04-24T09:30:00Z" },
    "dayCompleted": false,
    "planCompleted": false
  }
}
```

**Errors:** `404` not found — `403` not owner — `400` already completed

---

### PATCH /steps/:id/uncomplete
**Description:** Unmark a step as complete. Clears `isCompleted` and `completedAt`. Cascades upward — if the parent PlanDay was marked complete, it is reverted to incomplete. If the Plan was `COMPLETED`, it reverts to `IN_PROGRESS`. Parent SavedItem status reverts from `COMPLETED` to `IN_PROGRESS` accordingly.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T09:35:00.000Z",
  "data": {
    "step": { "id": "clxstep1", "isCompleted": false, "completedAt": null },
    "dayReverted": false,
    "planReverted": false
  }
}
```

**Errors:** `404` not found — `403` not owner — `400` already incomplete
Note: If parent plan is `PAUSED`, uncompleting a step keeps plan status `PAUSED`. If parent plan is `COMPLETED`, it reverts to `IN_PROGRESS`.

---

### PATCH /steps/:id/note
**Description:** Add, update, or clear a personal note on a step. Pass a string to set the note, pass `null` to clear it. Notes are visible only to the user and are not used by Gemini.

**Auth required:** Yes

**Request body:**
```json
{
  "userNote": "Remember to check the official docs for the decorators section"
}
```

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T10:00:00.000Z",
  "data": {
    "id": "clxstep1",
    "userNote": "Remember to check the official docs for the decorators section",
    "updatedAt": "2026-04-24T10:00:00Z"
  }
}
```

**Errors:** `404` not found — `403` not owner

---

---

# 5. PLAN DAYS

---

### GET /days/:id
**Description:** Get a single plan day with all its steps and their completion states. Useful for loading one day at a time in the execution view rather than loading the entire plan on every interaction.

**Auth required:** Yes

**Response `200`:**
```json
{
x`  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T09:00:00.000Z",
  "data": {
    "id": "clxday1",
    "dayNumber": 1,
    "title": "Getting Started with NestJS",
    "isCompleted": false,
    "completedAt": null,
    "steps": [
      {
        "id": "clxstep1",
        "title": "Watch intro section",
        "description": "Covers core concepts...",
        "estimatedMinutes": 15,
        "isCompleted": true,
        "completedAt": "2026-04-24T09:00:00Z",
        "userNote": null
      }
    ]
  }
}
```

**Errors:** `404` not found — `403` not owner

---

### PATCH /days/:id/complete
**Description:** Manually mark an entire day and all its steps as complete in one action. Sets `isCompleted: true` and `completedAt` on the day and on every step within it. Triggers the same plan completion cascade check as individual step completion.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T09:30:00.000Z",
  "data": {
    "id": "clxday1",
    "isCompleted": true,
    "completedAt": "2026-04-24T09:30:00Z",
    "planCompleted": false
  }
}
```

**Errors:** `404` not found — `403` not owner
Idempotency: calling complete on an already completed day returns `200` with current state (no-op).

---

### PATCH /days/:id/uncomplete
**Description:** Unmark an entire day and all its steps as incomplete. Clears `isCompleted` and `completedAt` on the day and every step within it. Cascades upward — reverts plan status from `COMPLETED` to `IN_PROGRESS` if applicable.

**Auth required:** Yes

**Response `200`:**
```json
{
  "statusCode": 200,
  "message": "Success",
  "timestamp": "2026-04-24T09:35:00.000Z",
  "data": {
    "id": "clxday1",
    "isCompleted": false,
    "completedAt": null,
    "planReverted": false
  }
}
```

**Errors:** `404` not found — `403` not owner
Idempotency: calling uncomplete on an already incomplete day returns `200` with current state (no-op).
Cascade note: uncomplete forces parent plan and saved item back to `IN_PROGRESS`.

---

---

# 6. SHORT LINKS

---

### POST /shortlinks
**Description:** Create a new ActionLayer short link. Accepts any URL and optional custom title and description. Fetches metadata (title, description, thumbnail) from the URL using Cheerio. Calls Gemini to detect content type. Generates a unique 6-character code using nanoid. Creator does not need to be authenticated — anonymous creation is supported for the go.actionlayer.app web page. If authenticated, `createdBy` is set to the user ID.

**Auth required:** No (optional)

**Request body:**
```json
{
  "originalUrl": "https://www.youtube.com/watch?v=abc123",
  "customTitle": "Watch this before my next post",
  "customDescription": "Full NestJS tutorial I mentioned in the reel"
}
```

**Response `201`:**
```json
{
  "data": {
    "id": "clxlink1",
    "code": "abc123",
    "originalUrl": "https://www.youtube.com/watch?v=abc123",
    "title": "NestJS Full Course 2026",
    "description": "Learn NestJS from scratch...",
    "thumbnail": "https://img.youtube.com/vi/abc123/hq720.jpg",
    "contentType": "VIDEO",
    "customTitle": "Watch this before my next post",
    "customDescription": "Full NestJS tutorial I mentioned in the reel",
    "tapCount": 0,
    "saveCount": 0,
    "planCount": 0,
    "completeCount": 0,
    "shortUrl": "https://go.actionlayer.app/s/abc123",
    "createdAt": "2026-04-24T10:00:00Z"
  }
}
```

**Errors:** `400` invalid URL — `401` invalid/expired bearer token (when provided)
Fallback behavior: if metadata fetch or Gemini detection fails, the short link is still created with best-effort metadata and `contentType=BOOKMARK`.

---

### GET /shortlinks/:code
**Description:** Resolve a short link by its 6-character code. Returns the original URL and all metadata without redirecting. Used by the mobile app when handling a deep link tap — the app reads the metadata before creating the SavedItem. Also used by the go.actionlayer.app landing page to show a rich preview of the link. Increments `tapCount` on each call.

**Auth required:** No

**Response `200`:**
```json
{
  "data": {
    "code": "abc123",
    "originalUrl": "https://www.youtube.com/watch?v=abc123",
    "title": "NestJS Full Course 2026",
    "description": "Learn NestJS from scratch...",
    "thumbnail": "https://img.youtube.com/vi/abc123/hq720.jpg",
    "contentType": "VIDEO",
    "customTitle": "Watch this before my next post",
    "customDescription": "Full NestJS tutorial I mentioned in the reel",
    "tapCount": 142
  }
}
```

**Errors:** `404` code not found

---

### GET /shortlinks/:code/redirect
**Description:** Public redirect endpoint. Increments `tapCount` and issues an HTTP `302` redirect to the `originalUrl`. Used exclusively when a user who does not have the ActionLayer app taps the short link — their browser hits this endpoint and is redirected to the real destination. The landing page at `go.actionlayer.app/s/:code` handles the app-installed vs not-installed decision before this redirect fires.

**Auth required:** No

**Response `302`:** Redirect to `originalUrl`

**Errors:** `404` code not found

---

### GET /shortlinks
**Description:** Get all short links created by the current authenticated user. Returns each link with its `tapCount` so creators can see how many people tapped each link. Sorted by `createdAt` descending.

**Auth required:** Yes

**Response `200`:**
```json
{
  "data": {
    "shortLinks": [
      {
        "id": "clxlink1",
        "code": "abc123",
        "originalUrl": "https://youtube.com/watch?v=abc123",
        "title": "NestJS Full Course 2026",
        "contentType": "VIDEO",
        "customTitle": "Watch this before my next post",
        "tapCount": 142,
        "saveCount": 12,
        "planCount": 8,
        "completeCount": 3,
        "shortUrl": "https://go.actionlayer.app/s/abc123",
        "createdAt": "2026-04-24T10:00:00Z"
      }
    ],
    "total": 5
  }
}
```

---

### DELETE /shortlinks/:id
**Description:** Delete a short link by ID. Only authenticated users can delete their own links — `createdBy` must match the requesting user ID. Anonymously created links (where `createdBy` is null) cannot be deleted via this endpoint.

**Auth required:** Yes

**Response `200`:**
```json
{
  "message": "Short link deleted successfully"
}
```

**Errors:** `404` not found — `403` not owner

---

---

# 7. NOTIFICATIONS

---

### POST /notifications/push-token
**Description:** Save or update the Expo push notification token for the current user's device. Called on every app launch after notification permission is granted. If a token already exists for this user it is overwritten — a user can only have one active push token at a time in V1.

**Auth required:** Yes

**Request body:**
```json
{
  "pushToken": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]"
}
```

**Response `200`:**
```json
{
  "message": "Push token saved"
}
```

**Errors:** `400` invalid token format

---

### DELETE /notifications/push-token
**Description:** Remove the push token for the current user. Called when the user logs out or disables notifications in app settings. Ensures no push notifications are delivered after logout.

**Auth required:** Yes

**Response `200`:**
```json
{
  "message": "Push token removed"
}
```

---

### POST /notifications/send *(Internal)*
**Description:** Internal endpoint called exclusively by the BullMQ reminder scheduler job — not accessible from the mobile app. Sends a push notification to a specific user's device via the Expo Push API. Accepts a user ID, title, body, and optional data payload for deep linking directly to the relevant item.

**Auth required:** Internal service only

**Request body:**
```json
{
  "userId": "clx123abc",
  "title": "Reminder",
  "body": "You saved this 3 days ago — ready to continue?",
  "data": {
    "itemId": "clx456def",
    "screen": "ItemDetail"
  }
}
```

**Response `200`:**
```json
{
  "message": "Notification sent"
}
```

---

---

# 8. PROCESSING *(Internal — BullMQ Workers)*

---

### POST /processing/metadata *(Internal)*
**Description:** Internal worker endpoint triggered by BullMQ after a new item is saved. Fetches the URL using Cheerio to extract Open Graph metadata — title, description, og:image. Falls back to Puppeteer for JavaScript-rendered pages that Cheerio cannot read. Updates the SavedItem with the fetched values. Does not update `isProcessed` — that happens after content type detection completes.

**Auth required:** Internal service only

**Request body:**
```json
{
  "itemId": "clx456def"
}
```

**Response `200`:**
```json
{
  "message": "Metadata updated",
  "data": {
    "title": "NestJS Full Course 2026",
    "description": "Learn NestJS from scratch...",
    "thumbnailUrl": "https://img.youtube.com/vi/abc123/hq720.jpg"
  }
}
```

---

### POST /processing/detect-type *(Internal)*
**Description:** Internal worker endpoint triggered by BullMQ after metadata is fetched. Calls Gemini 2.5 Flash-Lite with the URL, title, description, and page content summary to classify the content type. Updates `contentType` on the SavedItem and sets `isProcessed: true` to signal the mobile app that the card is ready to display.

**Auth required:** Internal service only

**Request body:**
```json
{
  "itemId": "clx456def"
}
```

**Response `200`:**
```json
{
  "message": "Content type detected",
  "data": {
    "contentType": "VIDEO",
    "isProcessed": true
  }
}
```

---

---

# 8. CREATOR PLANS

> **Role:** Most routes require `CREATOR` in JWT (`role` claim). Refresh token after `upgrade-to-creator`.
> **Public:** `GET /creator-plans/discover`, `GET /creator-plans/by-share-code/:code`

---

### POST /customer/auth/upgrade-to-creator
**Description:** Self-serve upgrade from `CONSUMER` to `CREATOR`. Idempotent if already a creator.

**Auth required:** Yes

**Response `200`:**
```json
{
  "data": {
    "id": "clx123",
    "email": "creator@example.com",
    "name": "Alex",
    "role": "CREATOR",
    "message": "Upgraded to creator. Refresh your token to update JWT role."
  }
}
```

---

### GET /creator-plans/discover
**Description:** List published public creator plans (paginated).

**Auth required:** No

**Query:** `search`, `category`, `difficulty`, `sort` (`popular` | `newest` | `completion`), `page`, `limit`

---

### GET /creator-plans/by-share-code/:code
**Description:** Resolve a published plan by share code (deep link `go.actionlayer.app/p/{code}`).

**Auth required:** No

---

### POST /creator-plans
**Description:** Create a draft creator plan.

**Auth required:** Yes — `CREATOR` role

**Request body:**
```json
{
  "title": "30-Day NestJS Mastery",
  "description": "From zero to production API",
  "estimatedDays": 30,
  "dailyMinutes": 45,
  "difficulty": "Intermediate",
  "visibility": "PUBLIC"
}
```

---

### GET /creator-plans
**Description:** List all creator plans owned by the authenticated creator.

**Auth required:** Yes — `CREATOR` role

---

### GET /creator-plans/:id
**Description:** Get full creator plan with days and steps.

**Auth required:** Yes — `CREATOR` role (owner only)

---

### PATCH /creator-plans/:id
**Description:** Update draft or published plan metadata. Cannot change `estimatedDays` / `dailyMinutes` after publish.

**Auth required:** Yes — `CREATOR` role

---

### DELETE /creator-plans/:id
**Description:** Delete **draft** plans only.

**Auth required:** Yes — `CREATOR` role

**Errors:** `400` if plan is published (use archive instead)

---

### POST /creator-plans/:id/publish
**Description:** Publish plan — requires ≥1 day with ≥1 step; generates `shareCode`.

**Auth required:** Yes — `CREATOR` role

---

### POST /creator-plans/:id/archive
**Description:** Archive plan; existing enrollments remain active.

**Auth required:** Yes — `CREATOR` role

---

### GET /creator-plans/:id/analytics
**Description:** Enrollment and per-day completion analytics for the creator.

**Auth required:** Yes — `CREATOR` role

---

# 9. CREATOR PLAN BUILDER (Days & Steps)

### POST /creator-plans/:planId/days
**Auth required:** Yes — `CREATOR` role — parent plan must be `DRAFT`

### PATCH /creator-plan-days/:id
### DELETE /creator-plan-days/:id
### POST /creator-plans/:planId/days/reorder

**Body (reorder):** `{ "orderedIds": ["dayId1", "dayId2"] }`

---

### POST /creator-plan-days/:dayId/steps
**Auth required:** Yes — `CREATOR` role — parent plan must be `DRAFT`

**Request body:**
```json
{
  "title": "Watch module intro",
  "taskType": "WATCH",
  "url": "https://www.youtube.com/watch?v=abc",
  "estimatedMinutes": 15
}
```

### PATCH /creator-plan-steps/:id
### DELETE /creator-plan-steps/:id

---

# 10. ENROLLMENTS

### POST /enrollments
**Description:** Enroll in a published creator plan. Creates `SavedItem` + personal `Plan` copy (`planType: CREATOR_ENROLLMENT`).

**Auth required:** Yes (any authenticated user)

**Request body:**
```json
{
  "creatorPlanId": "clxCreatorPlanId"
}
```

**Errors:** `409` already enrolled — `400` draft / closed timed enrollment

---

### GET /enrollments
**Description:** List current user's enrollments with plan progress summary.

**Auth required:** Yes

---

### GET /enrollments/status/:creatorPlanId
**Description:** Check if user is enrolled in a specific creator plan.

**Auth required:** Yes

---

### DELETE /enrollments/:id
**Description:** Unenroll — removes enrollment, personal plan copy, and saved item; decrements `enrollCount`.

**Auth required:** Yes

---

# API Summary

| Module | Count | Endpoints |
|---|---|---|
| Auth | 8 | register, login, refresh, me (GET/PATCH), password, delete account, upgrade-to-creator |
| Saved Items | 10 | save, from-shortlink, list, get, status, favorite, category, reminder, delete, categories |
| Plans | 6 | preview, regenerate, save, get, status, delete |
| Plan Steps | 3 | complete, uncomplete, note |
| Plan Days | 3 | get, complete, uncomplete |
| Short Links | 5 | create, resolve, redirect, list, delete |
| Creator Plans | 10 | discover, by-share-code, CRUD, publish, archive, analytics |
| Creator Plan Days | 4 | add, update, delete, reorder |
| Creator Plan Steps | 3 | add, update, delete |
| Enrollments | 4 | enroll, list, status, unenroll |
| Notifications | 3 | save token, remove token, send (internal) |
| Processing | 2 | metadata (internal), detect-type (internal) |
| **Total** | **58** | |

---

*Last updated: May 2026 — ActionLayer V1 (Phase 2 Creator System)*
