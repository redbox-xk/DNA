# DNA Messenger

A real-time encrypted mobile messenger app called **DNA** (Decentralized Network Access) built with Expo (React Native), Express (WebSocket), and PostgreSQL.

## Architecture

```
pnpm monorepo
├── artifacts/
│   ├── cryptid/           # Expo mobile app (DNA branding, white design)
│   └── api-server/        # Express HTTP + WebSocket backend
├── lib/
│   ├── db/                # Drizzle ORM schema + PostgreSQL
│   ├── api-spec/          # OpenAPI spec + codegen (orval)
│   ├── api-client-react/  # Generated React Query hooks
│   └── api-zod/           # Generated Zod validators
└── scripts/               # Migration scripts
```

## Features

- **User Auth**: Register with username + password → receive one-time recovery key (.txt download)
- **No duplicate usernames**: DB unique constraint + backend 409 check
- **JWT auth**: 30-day tokens, stored in AsyncStorage
- **Friend request system**: Send request → recipient approves/declines → conversation created
- **Real-time messaging**: WebSocket server (`/api/ws?token=...`) broadcasts messages instantly
- **Online presence**: WebSocket connection tracking, live online user count
- **Typing indicators**: Real-time typing events over WebSocket
- **DNA white design**: White/light UI, DNA helix animation on auth screens, A/T/G/C nucleotide color scheme (green/red/blue/gold)
- **Works over any network**: HTTP + WebSocket work over WiFi, mobile data, GPRS

## Backend Routes

- `POST /api/auth/register` — Create account, returns JWT + recovery key (plaintext, one-time)
- `POST /api/auth/login` — Returns JWT
- `POST /api/auth/recover` — Reset password using recovery key
- `GET /api/users` — Search users by username
- `GET /api/users/me` — Current user profile
- `GET /api/users/online` — Online count + total users
- `GET /api/requests` — Incoming/outgoing chat requests
- `POST /api/requests` — Send chat request
- `PUT /api/requests/:id` — Accept or decline request
- `GET /api/conversations` — List accepted conversations
- `GET /api/conversations/:id/messages` — Message history
- `POST /api/conversations/:id/messages` — Send message

## WebSocket Events (from server)

- `connected` — Connection confirmed
- `presence` — Online count + online user IDs broadcast
- `new_message` — Real-time message delivery
- `chat_request` — Incoming chat request notification
- `request_response` — Chat request accepted/declined notification
- `typing` — Typing indicator from other user

## Database Schema

- `users`: id, username (unique), password_hash, recovery_key_hash, created_at, last_seen
- `chat_requests`: id, from_user_id, to_user_id, status (pending/accepted/declined)
- `conversations`: id, user1_id, user2_id, created_at
- `messages`: id, conversation_id, sender_id, content, created_at, read_at

## DNA Color System

- **A** (Adenine) = Green `#22C55E`
- **T** (Thymine) = Red `#EF4444`
- **G** (Guanine) = Blue `#3B82F6`
- **C** (Cytosine) = Gold `#F59E0B`

## Expo App Structure

```
artifacts/cryptid/
├── app/
│   ├── _layout.tsx         # Root stack (auth providers, fonts)
│   ├── index.tsx           # Auth redirect
│   ├── login.tsx           # Login + account recovery
│   ├── register.tsx        # Register + recovery key download
│   ├── (tabs)/
│   │   ├── _layout.tsx     # Tab navigation (Chats / Requests / People)
│   │   ├── index.tsx       # Conversations list + online count
│   │   ├── requests.tsx    # Pending chat requests
│   │   └── discover.tsx    # User search + send requests
│   └── chat/[id].tsx       # Real-time chat screen
├── context/
│   ├── AuthContext.tsx     # JWT + user state (AsyncStorage)
│   └── SocketContext.tsx   # WebSocket connection + event dispatch
├── components/
│   ├── DNAHelix.tsx        # Animated DNA double helix component
│   └── ErrorBoundary.tsx   # React error boundary
└── constants/
    └── colors.ts           # DNA color system + theme tokens
```

## Environment

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned)
- `JWT_SECRET` — JWT signing secret (optional, has fallback)
- `PORT` — Auto-assigned by Replit per artifact
