# Campus Cleanliness Reporting & Monitoring System

A local reviewer prototype for fictional campus reports. No actual campus complaint transmission, student identities, photographs or independently verified cleanup is supported.

- Students register as students only, submit bounded fictional text/location reports and read only their own reports.
- Operators provision staff/admin roles out of band. Admin assigns one valid staff member to a pending report. The assigned staff member can move Assigned → In Progress → Completed (staff-reported, not verified); only admin can close the reported completion. Closed report owners may submit one bounded 1–5 feedback rating.
- Image upload/storage and proof processing are disabled, including legacy external image links. No Cloudinary/AI service or sample-image provider is called. Failed data requests show unavailable, not synthetic records or fake completion.
- Public demo metrics are not performance claims. Local admin analytics reflect saved reports and staff-reported status, with null timing/rating where no data exists.

## 🏗️ Technical Architecture

The project follows a modern full-stack architecture with a clear separation of concerns.

### Frontend
- **React 19**: Core UI library.
- **Vite**: High-performance build tool and development server.
- **Tailwind CSS v4**: Utility-first styling with the latest features.
- **Lucide React**: Minimalist and consistent iconography.
- **Recharts**: Interactive data visualization for analytics.
- **Motion**: Smooth animations and transitions.

### Backend
- **Node.js & Express**: Robust server-side framework.
- **Sequelize ORM**: Database management and abstraction.
- **SQLite**: Lightweight, file-based database (ideal for development and small-scale deployment).
- **JWT (JSON Web Tokens)**: Secure, stateless authentication.
- **Bcryptjs**: Industry-standard password hashing.
- **Multer**: Bounded text-only multipart parsing; file parts are rejected.

### Data Flow
1. **Authentication**: Users log in via JWT-protected routes.
2. **Reporting**: Students submit complaints which are stored in the database.
3. **Assignment**: Admins assign staff to complaints.
4. **Resolution**: Assigned staff record status; photo proof is disabled.
5. **Closure**: Admin records closure; report owner may submit feedback.

## 🚀 Getting Started

To implement and run this project on your local machine or another device, follow these steps:

### Prerequisites
- **Node.js** (v24 tested)
- **npm** (comes with Node.js)

### Installation & Setup

1. **Clone the repository** (or download the source code).
2. **Navigate to the project directory**:
   ```bash
   cd Smart-Campus-Cleanliness-Reporting-and-Monitoring-System-
   ```
3. **Install dependencies**:
   ```bash
   npm ci
   ```
4. **Set up environment variables**:
   Create a `.env` file in the root directory based on `.env.example`.
   ```env
   JWT_SECRET=<generate unique random secret with node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))">
   DATABASE_URL=sqlite:./reviewer.sqlite
   ```
5. **Run the development server**:
   ```bash
   npm run dev
   ```
6. **Access the application**:
   Open your browser and go to `http://localhost:3000`.

## 📂 Project Structure

```text
├── server/               # Backend Express server
│   ├── config/           # Database configuration
│   ├── controllers/      # Route logic handlers
│   ├── models/           # Sequelize database models
│   ├── routes/           # API endpoint definitions
│   └── index.ts          # Server entry point
├── src/                  # Frontend React application
│   ├── api/              # Axios instance and API calls
│   ├── components/       # Reusable UI components
│   ├── context/          # Auth and global state
│   ├── lib/              # Utilities and mock data
│   ├── pages/            # Main dashboard and form views
│   ├── App.tsx           # Routing and protected routes
│   └── main.tsx          # React entry point
├── public/               # Static assets
├── index.html            # HTML template
└── package.json          # Project dependencies and scripts
```

## Local reviewer verification

No guest-token or email-name role shortcuts. Public registration is student-only. To prepare role-specific, fictional fixtures from an empty reviewer SQLite database, explicitly run from the project root:

```bash
DATABASE_URL=sqlite:./reviewer.sqlite REVIEWER_PASSWORD='<your chosen synthetic password, 12–72 bytes>' npm run seed:reviewer
npm run dev
```

The seed command is local-only, explicit, and refuses a nonempty users table. No user records are changed automatically. It creates fictional reviewer accounts only. Run `npm test` (isolated in-memory SQLite with synthetic accounts and actual role checks), `npm run lint` and `npm run build`.

Production blockers: operator-verified real account provisioning, revocation/rate limiting, secure private evidence upload with byte/type/metadata validation and retention, privacy/security review, persistent database/storage and backup/rollback, audit and scale tests. The existing Vercel/SQLite setup is not validated as a persistent deployment. Do not use it for real campus complaints. Start with a fresh reviewer database; legacy accounts, assignments and completion records from earlier insecure versions are not trusted.

## 📜 License

This project is open-source and available under the MIT License.

## Engineering review

| Implementation area | Code or documentation |
| --- | --- |
| Role-based UI | [`src`](src) |
| API and issue workflow | [`server`](server) |
| Build scripts | [`package.json`](package.json) |

Validate reporting, assignment and status transitions with fictional reports. Confirm server-side access and avoid identifying photographs.

For code review, open a scoped [issue](https://github.com/JSR2406/Smart-Campus-Cleanliness-Reporting-and-Monitoring-System-/issues) or [pull request](https://github.com/JSR2406/Smart-Campus-Cleanliness-Reporting-and-Monitoring-System-/pulls) with a reproducible case and the relevant verification result.
