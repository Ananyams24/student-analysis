
from fastapi import FastAPI  # type: ignore
from fastapi.middleware.cors import CORSMiddleware  # type: ignore
from sqlalchemy import inspect, text

from app.database import Base, engine
from app.routers import students, uploads, dashboard

# Create tables and safely add newer columns to an existing SQLite database.
Base.metadata.create_all(bind=engine)
with engine.begin() as connection:
    columns = {column["name"] for column in inspect(connection).get_columns("students")}
    if "semester" not in columns:
        connection.execute(text("ALTER TABLE students ADD COLUMN semester INTEGER"))

# Initialize FastAPI
app = FastAPI(
    title="Student Performance Analytics API",
    description="Student Management and Performance Analytics System",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://student-analysis-flame.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(students.router)
app.include_router(uploads.router)
app.include_router(dashboard.router)


@app.get("/")
def home():
    return {
        "message": "Student Performance Analytics API",
        "status": "running",
        "documentation": "/docs"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
