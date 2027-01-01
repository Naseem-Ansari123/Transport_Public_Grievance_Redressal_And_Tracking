# 🔴 JanConnect — Smart Civic Issue Management Platform

<p align="center">

  **One Issue. One Incident. One Verified Resolution.**

  A smart civic grievance management platform that connects citizens, administrators, and field officers to report, manage, track, and verify public infrastructure issues.

</p>

---

## 🌐 About The Project

JanConnect is a civic issue management platform designed to make public grievance handling more transparent, organized, and accountable.

Citizens can report local problems such as potholes, garbage accumulation, water leakage, damaged streetlights, and drainage issues.

The platform identifies potentially similar complaints, helps administrators group them into a single incident, assigns field officers, tracks resolution deadlines, and allows citizens to verify whether the issue has actually been fixed.

## ✨ Key Features

### 👤 Citizen Portal
- Register and securely log in.
- Submit civic complaints with descriptions, photos, and geographical locations.
- Get AI-assisted complaint classification and severity estimation.
- Check for potentially duplicate complaints before submission.
- Track complaint status and progress.
- View complaint timelines.
- Verify completed work or reject unsatisfactory resolutions.

### 🛡️ Admin Dashboard
- Monitor complaints through a centralized dashboard.
- Review and group duplicate complaints into incidents.
- View AI-assisted priority scores.
- Assign incidents to field officers.
- Set Service Level Agreement (SLA) deadlines.
- Monitor overdue incidents.
- Manually adjust incident priority with a reason.
- View incident locations on an interactive map.
- Reopen or close incidents after community review.

### 👷 Officer Portal
- View assigned incidents.
- Track SLA deadlines.
- Update incident progress.
- Add progress notes.
- Upload resolution evidence and after-photos.
- Submit completed work for citizen verification.

## 🚀 How It Works

```mermaid
flowchart TD
    A[Citizen Reports Issue] --> B[AI Classification]
    B --> C[Duplicate Detection]
    C --> D[Admin Reviews Similar Reports]
    D --> E[Group Into One Incident]
    E --> F[Priority Score and SLA]
    F --> G[Assign Field Officer]
    G --> H[Officer Resolves Issue]
    H --> I[Upload Resolution Evidence]
    I --> J[Citizen Verification]
    J --> K{All Citizens Confirm?}
    K -->|Yes| L[Verified Resolved]
    K -->|No / Rejected| M[Admin Review]
    M --> G
```

## 🧠 Smart Features

| Feature | Description |
|---|---|
| AI Classification | Gemini-assisted civic complaint classification |
| Duplicate Detection | Identifies similar complaints using location and text similarity |
| Priority Scoring | Calculates priority using severity, affected citizens, waiting time, and recurrence |
| SLA Monitoring | Tracks deadlines and overdue incidents |
| Community Verification | Requires linked citizens to confirm the resolution |
| Interactive Map | Displays incident locations using Leaflet |

**Fallback support:** If Gemini is unavailable or not configured, the application uses keyword-based classification rules.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| AI Integration | Google Gemini API |
| Maps | Leaflet |
| HTTP Client | Axios |
| Testing | Node.js Test Runner, Playwright |

## 📸 Screenshots

Add your actual project screenshots here.

| Citizen Portal | Admin Dashboard |
|---|---|
| <!-- Add citizen screenshot --> | <!-- Add admin screenshot --> |

| Officer Portal | Incident Map |
|---|---|
| <!-- Add officer screenshot --> | <!-- Add map screenshot --> |

## ⚙️ Installation & Setup

### Prerequisites

- Node.js 20+
- MongoDB (local or MongoDB Atlas)
- npm
- Google Gemini API key (optional)

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd JanConnect
```

### 2. Setup Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder.

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_supported_gemini_model

CLIENT_URL=http://localhost:5173
UPLOAD_DIR=uploads

SEED_PASSWORD=your_demo_password
TEST_MONGODB_URI=your_test_database_url
```

### 3. Seed Demo Data (Optional)

```bash
npm run seed -- --reset
```

**Warning:** The `--reset` option deletes existing complaints, incidents, and votes before creating demo data.

### 4. Start Backend

```bash
npm start
```

Backend runs on:

`http://localhost:5000`

### 5. Setup Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on:

`http://localhost:5173`

## 🔐 Demo Accounts

The project provides seeded demo accounts for testing different user roles.

| Role | Email |
|---|---|
| Admin | admin@demo.test |
| Officer 1 | officer@demo.test |
| Officer 2 | officer2@demo.test |
| Citizen 1 | citizen1@demo.test |
| Citizen 2 | citizen2@demo.test |
| Citizen 3 | citizen3@demo.test |

**Password:** The value configured in `SEED_PASSWORD`.

## 🔌 API Overview

All backend endpoints use the `/api` prefix.

| Module | Endpoint | Method |
|---|---|---|
| Authentication | `/auth/register` | POST |
| Authentication | `/auth/login` | POST |
| Complaints | `/complaints` | GET / POST |
| Duplicate Detection | `/complaints/check-duplicates` | POST |
| Dashboard | `/dashboard` | GET |
| Admin | `/duplicates` | GET |
| Admin | `/incidents` | POST / GET |
| Incident Assignment | `/incidents/:id/assign` | PATCH |
| Incident Status | `/incidents/:id/status` | PATCH |
| Resolution Evidence | `/incidents/:id/resolution` | POST |
| Citizen Verification | `/incidents/:id/verify` | POST |
| Incident Map | `/map` | GET |

Protected endpoints require JWT authentication:

`Authorization: Bearer YOUR_TOKEN`

## 🧪 Testing

Run backend tests:

```bash
cd backend
npm test
```

The project includes backend API tests and browser-based end-to-end test coverage.

**Current test results:** 6 Node.js test cases passed, with additional API and browser workflow checks recorded in `TEST_RESULTS.txt`.

## 🔒 Security

- Password hashing using bcrypt.
- JWT-based authentication.
- Role-based access control.
- Environment variables for sensitive credentials.
- Image upload validation (JPG/PNG, maximum 2 MB).
- Restricted access to complaint photos and incident evidence.
- Never commit `.env` files or API credentials to GitHub.

## ⚠️ Deployment Notes

The frontend and backend require separate deployment configuration.

- **Frontend:** Can be deployed on Vercel.
- **Backend:** Deploy the Express application on a Node.js hosting platform or adapt it for Vercel Functions.
- **Database:** Use MongoDB Atlas or another accessible MongoDB deployment.
- **Environment Variables:** Configure backend secrets on the backend hosting platform.

Before deployment, configure the frontend API URL to point to your deployed backend. The current Vite proxy is for local development only.

Uploaded photos currently use local filesystem storage. For production hosting with ephemeral filesystems, use persistent object storage.

## 🔮 Future Enhancements

- Real-time complaint status notifications.
- Email and SMS notifications.
- Advanced AI-based duplicate detection.
- Analytics and civic issue heatmaps.
- Mobile application integration.
- Integration with government grievance platforms.

## 📌 Project Status

**Developed as a civic technology prototype.**

The platform demonstrates a complete complaint-to-community-verification workflow using citizen, admin, and officer roles.

---

## 👨‍💻 Author

**Naseem Ansari**

Computer Science Undergraduate | Full Stack Developer

- GitHub: [Naseem-Ansari123](https://github.com/Naseem-Ansari123)
- LinkedIn: [Connect with me](https://www.linkedin.com/in/naseem-ansari-524964324/)

---

<p align="center">

  **Built with ❤️ to make civic grievance management smarter, transparent, and accountable.**

  ⭐ If you find this project interesting, consider giving it a star!

</p>
