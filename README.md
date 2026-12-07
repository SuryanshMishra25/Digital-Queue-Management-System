# Digital Queue Management System

A web-based application designed to simplify queue management, reduce customer waiting time, and improve service efficiency. The system allows customers to generate tokens and enables administrators to manage queues through a dedicated admin dashboard.

## 🚀 Key Features

- **Token Generation:** Generate unique queue tokens easily.
- **Queue Management:** Manage customer queues efficiently.
- **Admin Dashboard:** Access and manage queue operations.
- **Priority-Based Serving:** Serve the next customer according to priority.
- **Token Tracking:** View pending and served tokens.
- **Daily Statistics:** Monitor daily token counts and queue activity.
- **Secure Admin Login:** Protect administrative operations using session-based authentication.
- **SQLite Database:** Store and manage queue records locally.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| HTML | Webpage Structure |
| CSS | Styling and Layout |
| JavaScript | Frontend Functionality |
| EJS | Dynamic Page Rendering |
| Node.js | Backend Runtime |
| Express.js | Server and API Development |
| SQLite | Database Management |

## 📁 Project Structure

```text
Digital-Queue-Management-System/
│
├── public/             # CSS, JavaScript and static files
├── views/              # EJS templates
├── routes/             # Application routes (if present)
├── queue.db            # Local SQLite database (not committed)
├── package.json        # Project dependencies and scripts
├── package-lock.json   # Dependency lock file
└── server.js           # Application entry point (if present)
```

*Note: The structure above is illustrative. Actual folders and filenames may vary.*

## ⚙️ Installation & Setup

### Prerequisites

- Node.js 22.5 or newer
- npm

### 1. Clone the Repository

```bash
git clone <your-repository-url>
```

### 2. Navigate to the Project Directory

```bash
cd Digital-Queue-Management-System
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Application

```bash
npm start
```

### 5. Open in Browser

```text
http://localhost:3000
```

## 🔐 Admin Dashboard

Access the admin panel:

```text
http://localhost:3000/admin
```

**Default Local Credentials:**

- Username: `admin`
- Password: `admin123`

For production deployment, configure `ADMIN_USER`, `ADMIN_PASSWORD`, and `SESSION_SECRET` environment variables. Do not use default credentials in production.

## 🔗 API Endpoints

| HTTP Method | Endpoint | Description |
|---|---|---|
| POST | `/api/generate_token` | Generate a new token |
| GET | `/api/tokens` | Retrieve today's tokens |
| GET | `/api/stats` | Retrieve daily statistics |
| POST | `/api/serve_token` | Serve a specific token |
| POST | `/api/serve_next` | Serve the next priority token |

### API Filters

- `/api/tokens?served=0` – Retrieve pending tokens.
- `/api/tokens?served=1` – Retrieve served tokens.

**Note:** Admin authentication is required for token-serving endpoints.

## 🗄️ Database

The application uses SQLite (`queue.db`) for storing queue information.

- Existing records are preserved when the application starts.
- Database files are excluded from GitHub to protect potentially sensitive information.
- A fresh clone automatically creates a new empty database on startup.
- `DATABASE_PATH` can be configured to use a custom database location.

## 🔒 Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Server port (default: 3000) |
| `ADMIN_USER` | Admin username |
| `ADMIN_PASSWORD` | Admin password |
| `SESSION_SECRET` | Session security key |
| `DATABASE_PATH` | SQLite database location |
| `NODE_ENV` | Application environment |

For production deployment, use HTTPS and set `NODE_ENV=production` to enable secure session cookies.

## 🔮 Future Enhancements

- Real-time queue updates.
- SMS notifications for customers.
- Multiple service counters.
- Advanced analytics and reports.
- Improved user experience and responsive design.
