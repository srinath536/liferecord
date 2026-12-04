# LifeRecord — AI-Powered Healthcare Management Platform

LifeRecord is a digital healthcare management platform designed to simplify medical record management, improve accessibility to health information, and streamline the handling of medical documents.

The platform combines secure authentication, structured health records, document processing, and intelligent information extraction to provide a centralized environment for managing healthcare information.

**Live Application:** https://liferecord-production.vercel.app/

## Features

- **Digital Health Records:** Centralized management of patient medical information and healthcare documents.
- **Secure Authentication:** JWT-based authentication using HTTP-only sessions.
- **Role-Based Access Control:** Access management based on user roles and permissions.
- **Document Processing:** OCR-based extraction of information from uploaded medical documents using Tesseract.
- **Intelligent Information Extraction:** NLP-based processing to identify relevant information from medical documents.
- **Backend API:** RESTful APIs for communication between the frontend and backend services.
- **Database Management:** MongoDB-backed storage for application and healthcare records.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, TypeScript |
| Backend | Python, FastAPI |
| Database | MongoDB |
| Authentication | JWT, HTTP-only cookies |
| OCR | Tesseract |
| NLP | spaCy, Transformers |
| Deployment | Vercel |

## Architecture

```text
             User
               |
               v
       Next.js Frontend
               |
               v
         FastAPI Backend
          /          \
         v            v
    MongoDB       Document
                  Processing
                     |
                OCR + NLP
                     |
                     v
             Extracted Information
```

## Getting Started

### Prerequisites

- Node.js and npm
- Python 3.10+
- MongoDB
- Tesseract OCR

### Clone the repository

```bash
git clone https://github.com/srinath536/liferecord.git
cd liferecord
```

### Frontend Setup

```bash
npm install
npm run dev
```

The frontend will be available at:

```text
http://localhost:3000
```

### Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create and activate a virtual environment:

```bash
python -m venv venv

# Windows
venv\Scripts\activate

# Linux / macOS
source venv/bin/activate
```

Install the dependencies and configure the required environment variables using the provided `.env.example` file.

Start the FastAPI application using the backend entry point.

## Project Structure

```text
liferecord/
├── api/
├── backend/
├── public/
├── scripts/
├── src/
├── .env.example
└── package.json
```

## Project Objective

LifeRecord explores how secure backend architecture, document intelligence, and modern web technologies can be combined to improve healthcare information management.

## Future Scope

- Enhanced medical document classification
- Improved healthcare data interoperability
- Advanced information extraction
- Additional healthcare workflow integrations

## Disclaimer

LifeRecord is a software project for healthcare information management and is not intended to replace professional medical diagnosis or clinical decision-making.

## License

See the repository for licensing information.
