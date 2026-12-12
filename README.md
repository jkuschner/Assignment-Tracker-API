# Syllabus & Assignment Tracker API

A Node.js, Express, and MongoDB backend service (with a built-in static demo UI) for managing academic assignments, course catalogs, AI-generated study breakdowns, and public holiday deadline checks.

## Tech Stack
- **Runtime & Framework:** Node.js (v18+ with native `fetch`), Express 5
- **Database:** MongoDB with Mongoose
- **Auth & Security:** JWT (`jsonwebtoken`), `bcryptjs`, Role-Based Access Control (`student`, `instructor`)
- **External APIs:** Google Gemini API, Nager.Date Public Holidays API

---

## Prerequisites
- [Node.js](https://nodejs.org/) **v18 or higher** and `npm`
- A running **MongoDB** instance (local MongoDB or a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster)
- A **Google Gemini API Key** (for the AI study breakdown endpoint)

---

## Local Setup & Run Guide

### 1. Clone the repository & install dependencies
```bash
git clone <your-github-repo-url>
cd Project_449
npm install
```

### 2. Configure environment variables
Create a `.env` file in the project root with the following variables:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/syllabus_tracker
JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_google_gemini_api_key_here
```

### 3. Start the application
- **Development mode (auto-reloads with nodemon):**
  ```bash
  npm run dev
  ```
- **Production mode:**
  ```bash
  npm start
  ```

Once running:
- **Demo Frontend:** `http://localhost:5000/`
- **Health Check:** `http://localhost:5000/api/health`

---

## API Endpoints Overview

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/register` | Public | Register a new `student` or `instructor` |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/tasks` | Private (JWT) | Get all tasks for logged-in user |
| `POST` | `/api/tasks` | Private (JWT) | Create a new task |
| `GET` | `/api/tasks/:id` | Private (JWT) | Get a single task by ID |
| `PUT` | `/api/tasks/:id` | Private (JWT) | Update a task or its subtasks |
| `DELETE` | `/api/tasks/:id` | Private (JWT) | Delete a task |
| `POST` | `/api/tasks/:id/ai-breakdown` | Private (JWT) | Generate 3–5 subtasks via Google Gemini |
| `GET` | `/api/courses` | Private (JWT) | List all courses |
| `POST` | `/api/courses` | Instructor Only | Create a new course (`403` for students) |
| `GET` | `/api/calendar/holidays` | Private (JWT) | Fetch upcoming public holidays (Nager.Date) |
| `GET` | `/api/calendar/check-date?date=YYYY-MM-DD` | Private (JWT) | Check if a due date falls on a US holiday |
