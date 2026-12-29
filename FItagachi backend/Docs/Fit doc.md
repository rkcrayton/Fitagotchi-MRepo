# Fitigachi Backend Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Project Structure](#project-structure)
3. [Core Concepts](#core-concepts)
4. [File-by-File Breakdown](#file-by-file-breakdown)
5. [API Endpoints](#api-endpoints)
6. [Authentication Flow](#authentication-flow)
7. [How Everything Works Together](#how-everything-works-together)

---

## Project Overview

This is a FastAPI backend for the Fitigachi fitness app. It supports:
- User registration with email/password
- Google OAuth authentication
- JWT token-based authentication
- Protected routes that require authentication
- User profile management

**Tech Stack:**
- **FastAPI** - Web framework
- **SQLAlchemy** - Database ORM (Object-Relational Mapping)
- **SQLite** - Database (can be swapped for PostgreSQL)
- **Pydantic** - Data validation
- **python-jose** - JWT token creation/verification
- **passlib** - Password hashing

---

## Project Structure

```
fitigachi-backend/
├── main.py              # Main app, all endpoints
├── config.py            # Settings and environment variables
├── database.py          # Database connection setup
├── models.py            # Database table definitions (User model)
├── schemas.py           # Pydantic schemas for request/response validation
├── auth.py              # Password hashing functions
├── jwt_handler.py       # JWT token creation and verification
├── oauth.py             # Google OAuth verification
├── dependencies.py      # Auth dependencies (get_current_user)
├── .env                 # Environment variables (SECRET_KEY, etc.)
├── .env.example         # Template for .env file
└── fitigachi.db         # SQLite database file (auto-generated)
```

---

## Core Concepts

### 1. **Environment Variables (.env)**
Settings that change between development and production are stored in `.env` file.
- Keeps secrets out of code
- Easy to change without editing code
- Each developer/server has their own `.env` file

### 2. **Database Models**
Python classes that represent database tables.
- `User` class → `users` table in database
- SQLAlchemy converts Python objects to SQL

### 3. **Schemas (Pydantic)**
Define what data the API accepts and returns.
- **Request schemas** - What clients send us (UserCreate, UserLogin)
- **Response schemas** - What we send back (UserResponse, Token)
- Automatic validation and documentation

### 4. **JWT Tokens**
Encrypted strings that prove a user is authenticated.
- User logs in → Gets token
- User includes token in requests → Server knows who they are
- Token expires after 24 hours

### 5. **Dependencies**
Reusable functions that FastAPI calls before endpoint functions.
- `Depends(get_db)` - Provides database session
- `Depends(get_current_user)` - Verifies token and gets user

### 6. **Async/Await**
All database operations are asynchronous (non-blocking).
- `async def` - Function is async
- `await` - Wait for this operation to complete
- Allows handling multiple requests simultaneously

---

## File-by-File Breakdown

### `config.py`

**Purpose:** Manages application settings from environment variables.

```python
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    APP_NAME: str = "Fitigachi"
    DEBUG: bool = True
    PORT: int = 8000
    SECRET_KEY: str
    DATABASE_URL: str = "sqlite+aiosqlite:///./fitigachi.db"
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    
    class Config:
        env_file = ".env"

settings = Settings()
```

**How it works:**
1. Reads `.env` file
2. Creates `settings` object with all values
3. Use anywhere: `settings.APP_NAME`, `settings.SECRET_KEY`, etc.

**Key settings:**
- `SECRET_KEY` - Used to sign JWT tokens (REQUIRED, must be random)
- `DATABASE_URL` - Where to store data
- `GOOGLE_CLIENT_ID/SECRET` - For Google OAuth

---

### `database.py`

**Purpose:** Sets up database connection and provides database sessions.

```python
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from config import settings

# Create database engine
engine = create_async_engine(settings.DATABASE_URL, echo=settings.DEBUG)

# Session maker
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

# Base class for all models
Base = declarative_base()

# Dependency to get DB session
async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
```

**Components:**

1. **`engine`** - The actual connection to the database file
2. **`AsyncSessionLocal`** - Factory that creates database sessions
3. **`Base`** - All models inherit from this
4. **`get_db()`** - Dependency that provides a DB session to endpoints

**How `get_db()` works:**
- Opens a database session
- Gives it to your endpoint function
- Commits changes if successful
- Rolls back if there's an error
- Always closes the session when done

---

### `models.py`

**Purpose:** Defines database tables as Python classes.

```python
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum
from sqlalchemy.sql import func
from database import Base
import enum

class AuthProvider(str, enum.Enum):
    LOCAL = "local"
    GOOGLE = "google"
    APPLE = "apple"

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    username = Column(String, unique=True, index=True, nullable=True)
    full_name = Column(String, nullable=True)
    hashed_password = Column(String, nullable=True)
    auth_provider = Column(Enum(AuthProvider), default=AuthProvider.LOCAL)
    oauth_id = Column(String, nullable=True, index=True)
    profile_picture = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
```

**Understanding the User model:**

| Column | Type | Purpose | Constraints |
|--------|------|---------|-------------|
| `id` | Integer | Unique user ID | Primary key, auto-increment |
| `email` | String | User's email | Unique, required, indexed |
| `username` | String | Display name | Unique, optional, indexed |
| `full_name` | String | User's full name | Optional |
| `hashed_password` | String | Encrypted password | Optional (only for LOCAL auth) |
| `auth_provider` | Enum | How they signed up | LOCAL, GOOGLE, or APPLE |
| `oauth_id` | String | Google/Apple user ID | Optional, indexed |
| `profile_picture` | String | URL to profile pic | Optional |
| `is_active` | Boolean | Account active? | Default: True |
| `created_at` | DateTime | When they signed up | Auto-set |

**Column constraints:**
- `primary_key=True` - Unique identifier for each row
- `unique=True` - No duplicates allowed
- `index=True` - Fast searching on this column
- `nullable=False` - Required field
- `nullable=True` - Optional field
- `default=...` - Default value if not provided

---

### `schemas.py`

**Purpose:** Define the shape of data going in/out of the API.

```python
from pydantic import BaseModel, EmailStr
from models import AuthProvider

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    username: str = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class GoogleLogin(BaseModel):
    id_token: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"

class UserResponse(BaseModel):
    id: int
    email: str
    username: str = None
    full_name: str = None
    profile_picture: str = None
    auth_provider: AuthProvider
    is_active: bool
    
    class Config:
        from_attributes = True
```

**Why separate schemas?**

1. **Security** - Never return passwords
2. **Validation** - Ensure data is correct format
3. **Documentation** - Auto-generates API docs
4. **Type safety** - Catches errors before runtime

**Schema types:**

- **Request schemas** (what users send):
  - `UserCreate` - Registration data
  - `UserLogin` - Login credentials
  - `GoogleLogin` - Google token

- **Response schemas** (what we send back):
  - `Token` - Login/register response with JWT
  - `UserResponse` - User info (no password!)

**Key features:**
- `EmailStr` - Validates email format
- `= None` - Optional field
- `from_attributes = True` - Can read from SQLAlchemy models

---

### `auth.py`

**Purpose:** Handle password hashing and verification.

```python
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    """Convert plain password to hashed version"""
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Check if password matches hash"""
    return pwd_context.verify(plain_password, hashed_password)
```

**How it works:**

**Registration:**
```python
plain_password = "mypassword123"
hashed = hash_password(plain_password)
# hashed = "$2b$12$randomlongstring..."
# Store hashed in database, NEVER store plain password
```

**Login:**
```python
user_input = "mypassword123"
stored_hash = "$2b$12$randomlongstring..."
is_valid = verify_password(user_input, stored_hash)
# Returns True if password is correct
```

**Why hash passwords?**
- If database is stolen, attackers can't see passwords
- Each hash is unique even for same password (salt)
- One-way process (can't reverse hash to get password)

---

### `jwt_handler.py`

**Purpose:** Create and verify JWT authentication tokens.

```python
from datetime import datetime, timedelta
from jose import JWTError, jwt
from config import settings

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

def create_access_token(data: dict) -> str:
    """Create a JWT token with user data"""
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> dict | None:
    """Decode and verify a JWT token"""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None
```

**Token flow:**

**Creating a token (login/register):**
```python
# User logs in, create token with their info
token = create_access_token({"user_id": 5, "email": "user@example.com"})
# Returns: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjo1LCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJleHAiOjE3MDYyNjQwMDB9.signature"
```

**Verifying a token (protected routes):**
```python
# User sends token in request
payload = decode_access_token(token)
# Returns: {"user_id": 5, "email": "user@example.com", "exp": 1706264000}
# Or None if invalid/expired
```

**Token structure:**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9  ← Header (algorithm info)
.
eyJ1c2VyX2lkIjo1LCJlbWFpbCI6InVzZXJA...  ← Payload (your data)
.
signature...                                ← Signature (proves it's real)
```

**Security:**
- Signed with `SECRET_KEY` - can't be forged
- Expires after 24 hours - user must re-login
- Stateless - server doesn't store tokens

---

### `oauth.py`

**Purpose:** Verify Google OAuth tokens from mobile apps.

```python
from httpx import AsyncClient

async def verify_google_token(token: str) -> dict | None:
    """Verify Google ID token and get user info"""
    async with AsyncClient() as client:
        response = await client.get(
            f"https://oauth2.googleapis.com/tokeninfo?id_token={token}"
        )
        
        if response.status_code == 200:
            data = response.json()
            return {
                "oauth_id": data.get("sub"),
                "email": data.get("email"),
                "full_name": data.get("name"),
                "profile_picture": data.get("picture"),
                "email_verified": data.get("email_verified", False)
            }
        return None
```

**How Google OAuth works:**

1. **Mobile app** - User clicks "Sign in with Google"
2. **Google SDK** - Shows Google login screen
3. **Google** - Verifies user, returns `id_token`
4. **Mobile app** - Sends `id_token` to your backend
5. **Your backend** - Calls `verify_google_token()` to check it's real
6. **Google servers** - Confirm token is valid, return user info
7. **Your backend** - Create/login user, return your own JWT token

**Why verify with Google?**
- Can't trust tokens from client
- Google confirms it's a real, valid token
- Get verified user info directly from Google

---

### `dependencies.py`

**Purpose:** Reusable functions for protecting routes.

```python
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from jwt_handler import decode_access_token
from models import User

security = HTTPBearer()

async def get_current_user(
    credentials = Depends(security),
    db: AsyncSession = Depends(get_db)
) -> User:
    """Get current authenticated user from JWT token"""
    
    # Extract token from "Bearer <token>"
    token = credentials.credentials
    
    # Decode token
    payload = decode_access_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    
    # Get user_id from token
    user_id = payload.get("user_id")
    if user_id is None:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    
    # Get user from database
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    
    if not user.is_active:
        raise HTTPException(status_code=403, detail="User account is inactive")
    
    return user
```

**How it works:**

```python
@app.get("/me")
async def get_profile(current_user: User = Depends(get_current_user)):
    return current_user
```

**Step by step:**
1. FastAPI sees `Depends(get_current_user)`
2. Calls `get_current_user()` function first
3. Function checks for Authorization header
4. Extracts and verifies token
5. Gets user from database
6. Returns user to endpoint function
7. If any step fails → 401 error, endpoint never runs

**This dependency:**
- ✅ Verifies token is valid
- ✅ Checks token hasn't expired
- ✅ Confirms user exists in database
- ✅ Ensures user account is active
- ✅ Provides user object to endpoint

---

### `main.py`

**Purpose:** The FastAPI application with all endpoints.

**Structure:**
```python
# Imports
from fastapi import FastAPI, Depends, HTTPException
from contextlib import asynccontextmanager
# ... other imports

# Lifespan event (startup/shutdown)
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Create database tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✅ Database tables created!")
    
    yield  # App runs here
    
    # Shutdown
    await engine.dispose()

# Create app
app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

# Public endpoints (no auth)
@app.post("/register")
@app.post("/login")
@app.post("/auth/google")

# Protected endpoints (auth required)
@app.get("/me", dependencies=[Depends(get_current_user)])
@app.put("/me", dependencies=[Depends(get_current_user)])
@app.delete("/me", dependencies=[Depends(get_current_user)])
```

---

## API Endpoints

### Public Endpoints (No authentication required)

#### `POST /register`
Register a new user with email/password.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "mypassword123",
  "username": "johndoe"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "username": "johndoe",
    "auth_provider": "local",
    "is_active": true
  }
}
```

**What happens:**
1. Validates email format
2. Checks if email already exists
3. Checks if username is taken
4. Hashes the password
5. Creates user in database
6. Creates JWT token
7. Returns token + user info

---

#### `POST /login`
Login with email/password.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "mypassword123"
}
```

**Response:** Same as register

**What happens:**
1. Finds user by email
2. Checks they registered with email/password (not OAuth)
3. Verifies password hash
4. Creates JWT token
5. Returns token + user info

**Errors:**
- `401` - Wrong email or password
- `400` - Account uses OAuth (Google/Apple)

---

#### `POST /auth/google`
Login/register with Google OAuth.

**Request:**
```json
{
  "id_token": "google_token_from_mobile_app"
}
```

**Response:** Same as register

**What happens:**
1. Verifies token with Google servers
2. Extracts user info from token
3. Checks if user exists (by `oauth_id` + provider)
4. If new user:
   - Checks email isn't used by another provider
   - Creates new user
5. Creates JWT token
6. Returns token + user info

---

### Protected Endpoints (Authentication required)

All these require `Authorization: Bearer <token>` header.

#### `GET /me`
Get current user's profile.

**Headers:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
{
  "id": 1,
  "email": "user@example.com",
  "username": "johndoe",
  "full_name": "John Doe",
  "profile_picture": "https://...",
  "auth_provider": "local",
  "is_active": true
}
```

---

#### `PUT /me`
Update current user's profile.

**Request:**
```json
{
  "username": "newusername",
  "full_name": "New Name"
}
```

**Response:** Updated user object

**What happens:**
1. Verifies token (via `get_current_user`)
2. If changing username, checks it's not taken
3. Updates user in database
4. Returns updated user

---

#### `DELETE /me`
Delete current user's account.

**Response:**
```json
{
  "message": "Account deleted successfully"
}
```

**What happens:**
1. Verifies token
2. Deletes user from database
3. All their data is removed

---

## Authentication Flow

### Email/Password Registration Flow

```
User                    Frontend                Backend                 Database
 |                         |                       |                        |
 |--1. Fill form---------->|                       |                        |
 |                         |--2. POST /register--->|                        |
 |                         |   {email, password}   |                        |
 |                         |                       |--3. Check email------->|
 |                         |                       |<--4. Not exists--------|
 |                         |                       |--5. Hash password------|
 |                         |                       |--6. Insert user------->|
 |                         |                       |<--7. User created------|
 |                         |                       |--8. Create JWT---------|
 |                         |<--9. Return token-----|                        |
 |<--10. Store token-------|                       |                        |
```

---

### Login Flow

```
User                    Frontend                Backend                 Database
 |                         |                       |                        |
 |--1. Enter credentials-->|                       |                        |
 |                         |--2. POST /login------>|                        |
 |                         |   {email, password}   |                        |
 |                         |                       |--3. Find user--------->|
 |                         |                       |<--4. User data---------|
 |                         |                       |--5. Verify password----|
 |                         |                       |--6. Create JWT---------|
 |                         |<--7. Return token-----|                        |
 |<--8. Store token--------|                       |                        |
```

---

### Google OAuth Flow

```
User        Mobile App       Google         Backend         Database
 |              |               |               |                |
 |--1. Tap----->|               |               |                |
 | "Google"     |               |               |                |
 |              |--2. Open----->|               |                |
 |              |   Google      |               |                |
 |              |   Sign-In     |               |                |
 |<--3. Login----------------------|            |                |
 |              |               |               |                |
 |              |<--4. id_token-|               |                |
 |              |               |               |                |
 |              |--5. POST /auth/google-------->|                |
 |              |   {id_token}  |               |                |
 |              |               |<--6. Verify---|                |
 |              |               |   token       |                |
 |              |               |--7. User----->|                |
 |              |               |   info        |                |
 |              |               |               |--8. Find/----->|
 |              |               |               |   Create       |
 |              |               |               |   user         |
 |              |               |               |<--9. User------|
 |              |               |               |   data         |
 |              |               |               |--10. Create----|
 |              |               |               |   JWT          |
 |              |<--11. Return token------------|                |
 |<--12. Store--|               |               |                |
 |   token      |               |               |                |
```

---

### Protected Route Request Flow

```
User        Frontend            Backend                 Database
 |              |                  |                        |
 |--1. Action-->|                  |                        |
 |              |--2. GET /me----->|                        |
 |              | Header:          |                        |
 |              | Authorization:   |                        |
 |              | Bearer <token>   |                        |
 |              |                  |--3. Extract token------|
 |              |                  |--4. Decode JWT---------|
 |              |                  |--5. Get user_id--------|
 |              |                  |--6. Query user-------->|
 |              |                  |<--7. User data---------|
 |              |                  |--8. Check is_active----|
 |              |<--9. Return data-|                        |
 |<--10. Show---|                  |                        |
 |   data       |                  |                        |
```

**If token is invalid/expired:**
```
Frontend            Backend
    |                  |
    |--GET /me-------->|
    | Bad token        |
    |                  |--Decode fails
    |                  |
    |<--401 Error------|
    |                  |
    |--Redirect to-----|
    |  login page      |
```

---

## How Everything Works Together

### The Big Picture

```
┌─────────────────────────────────────────────────────────────┐
│                        REQUEST FLOW                          │
└─────────────────────────────────────────────────────────────┘

1. Request comes in
   ↓
2. main.py receives it
   ↓
3. FastAPI checks endpoint definition
   ↓
4. Runs dependencies (if any)
   ├─ Depends(get_db) → database.py provides DB session
   └─ Depends(get_current_user) → dependencies.py verifies auth
   ↓
5. Validates request data with schemas.py
   ↓
6. Runs endpoint function
   ├─ May query database (models.py)
   ├─ May hash passwords (auth.py)
   ├─ May create tokens (jwt_handler.py)
   └─ May verify OAuth (oauth.py)
   ↓
7. Returns response (validated by schemas.py)
```

### Example: User Registration

**Request:** `POST /register`

```python
{
  "email": "test@example.com",
  "password": "mypass123",
  "username": "testuser"
}
```

**What happens (step by step):**

```
1. main.py @app.post("/register") receives request
   
2. FastAPI validates request body against UserCreate schema
   - schemas.py ensures email is valid format
   - Ensures password and email are provided
   
3. Depends(get_db) runs
   - database.py creates a database session
   - Provides it to the function
   
4. Function executes:
   
   a) Check if email exists:
      db.execute(select(User).where(User.email == "test@example.com"))
      - Uses models.py User class
      - SQLAlchemy converts to SQL: SELECT * FROM users WHERE email = 'test@example.com'
      
   b) Check if username exists:
      Same process for username
      
   c) Hash password:
      hashed_password = hash_password("mypass123")
      - auth.py converts "mypass123" → "$2b$12$randomhash..."
      
   d) Create user object:
      new_user = User(
          email="test@example.com",
          username="testuser",
          hashed_password="$2b$12$randomhash...",
          auth_provider=AuthProvider.LOCAL
      )
      - models.py User class
      
   e) Save to database:
      db.add(new_user)
      await db.commit()
      - SQLAlchemy converts to SQL: INSERT INTO users VALUES (...)
      
   f) Create JWT token:
      access_token = create_access_token({"user_id": 1, "email": "test@example.com"})
      - jwt_handler.py creates signed token
      
5. Return response:
   {
     "access_token": "eyJhbG...",
     "token_type": "bearer",
     "user": {...}
   }
   - FastAPI validates against Token schema
   - Converts User object to JSON using UserResponse schema
```

---

### Example: Accessing Protected Route

**Request:** `GET /me`
**Header:** `Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

```
1. main.py @app.get("/me") receives request
   
2. FastAPI sees Depends(get_current_user)
   
3. dependencies.py get_current_user() runs:
   
   a) HTTPBearer extracts token from header:
      "Bearer eyJhbGc..." → "eyJhbGc..."
      
   b) Decode token:
      payload = decode_access_token("eyJhbGc...")
      - jwt_handler.py verifies signature
      - Checks expiration
      - Returns: {"user_id": 1, "email": "test@example.com", "exp": 1706264000}
      
   c) Get user from database:
      db.execute(select(User).where(User.id == 1))
      - models.py User class
      - SQLAlchemy converts to SQL
      
   d) Check user exists and is active:
      if user is None: raise 401
      if not user.is_active: raise 403
      
   e) Return user object
   
4. Endpoint function receives user:
   async def get_my_profile(current_user: User = Depends(get_current_user)):
       return current_user
   
5. FastAPI validates response against UserResponse schema
   
6. Returns JSON to client
```

---

### File Dependencies Graph

```
main.py
├── config.py
├── database.py
│   └── config.py
├── models.py
│   └── database.py
├── schemas.py
│   └── models.py (for AuthProvider enum)
├── auth.py
├── jwt_handler.py
│   └── config.py
├── oauth.py
└── dependencies.py
    ├── database.py
    ├── jwt_handler.py
    └── models.py
```

**Dependency flow:**
- Everything depends on `config.py` for settings
- `database.py` is needed by anything touching the database
- `models.py` defines table structure
- `schemas.py` defines API contract
- Helper modules (`auth.py`, `jwt_handler.py`, `oauth.py`) are standalone
- `dependencies.py` ties it all together for protected routes

---

## Common Patterns

### Pattern 1: Database Query

```python
# Import
from sqlalchemy import select
from models import User

# Query
result = await db.execute(select(User).where(User.email == "test@example.com"))
user = result.scalar_one_or_none()

# Explanation:
# - select(User) → SELECT * FROM users
# - .where(User.email == "...") → WHERE email = '...'
# - await db.execute(...) → Run the query
# - .scalar_one_or_none() → Get one result or None
```

### Pattern 2: Creating a Record

```python
# Create object
new_user = User(email="test@example.com", username="test")

# Add to session
db.add(new_user)

# Save to database
await db.commit()

# Refresh to get auto-generated fields (like id)
await db.refresh(new_user)
```

### Pattern 3: Updating a Record

```python
# Get user
user = await get_user_by_id(1)

# Modify
user.username = "newname"

# Save
await db.commit()
await db.refresh(user)
```

### Pattern 4: Protected Endpoint

```python
@app.get("/protected")
async def protected_route(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # current_user is automatically populated if auth is valid
    # db is the database session
    return {"message": f"Hello {current_user.email}"}
```

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `APP_NAME` | No | "Fitigachi" | Application name |
| `DEBUG` | No | True | Debug mode (verbose logging) |
| `PORT` | No | 8000 | Server port |
| `SECRET_KEY` | **YES** | - | JWT signing key (must be random) |
| `DATABASE_URL` | No | SQLite | Database connection string |
| `GOOGLE_CLIENT_ID` | No | "" | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | No | "" | Google OAuth secret |

**Generate a SECRET_KEY:**
```python
import secrets
print(secrets.token_hex(32))
```

---

## Database Schema

### `users` Table

```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email VARCHAR NOT NULL UNIQUE,
    username VARCHAR UNIQUE,
    full_name VARCHAR,
    hashed_password VARCHAR,
    auth_provider VARCHAR NOT NULL DEFAULT 'local',
    oauth_id VARCHAR,
    profile_picture VARCHAR,
    is_active BOOLEAN NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_users_email ON users(email);
CREATE INDEX ix_users_username ON users(username);
CREATE INDEX ix_users_oauth_id ON users(oauth_id);
```

---

## Security Considerations

### ✅ What we do well:

1. **Password Hashing** - Never store plain passwords
2. **JWT Tokens** - Signed and expire after 24 hours
3. **OAuth Verification** - Verify tokens with Google
4. **Input Validation** - Pydantic validates all inputs
5. **Separate Secrets** - `.env` file not in git

### ⚠️ What could be improved (future):

1. **HTTPS Only** - Should reject HTTP in production
2. **Rate Limiting** - Prevent brute force attacks
3. **Refresh Tokens** - Allow extending sessions without re-login
4. **Email Verification** - Confirm email addresses
5. **Password Requirements** - Enforce strong passwords
6. **CORS Configuration** - Limit which domains can access API

---

## Troubleshooting

### "Invalid or expired token"
- Token has expired (> 24 hours old)
- Token was tampered with
- SECRET_KEY changed (invalidates all tokens)
- **Fix:** Login again to get new token

### "Email already registered"
- User with that email exists
- May have registered with OAuth
- **Fix:** Try logging in or use different email

### "Invalid Google token"
- Token is expired or fake
- Network issue contacting Google
- **Fix:** Get fresh token from Google Sign-In

### Database errors
- File permissions on `fitigachi.db`
- Database file corrupted
- **Fix:** Delete `fitigachi.db` and restart (loses data!)

### Import errors
- Missing package
- **Fix:** `pip install -r requirements.txt`

---

## Next Steps / Future Enhancements

### Authentication:
- [ ] Add Apple OAuth
- [ ] Refresh tokens
- [ ] Email verification
- [ ] Password reset flow
- [ ] Two-factor authentication

### Features:
- [ ] Workout tracking models
- [ ] Achievement/badge system
- [ ] Social features (friends, feed)
- [ ] Profile pictures upload
- [ ] Push notifications
- [ ] Analytics/stats

### Infrastructure:
- [ ] Switch to PostgreSQL
- [ ] Add Redis for caching
- [ ] Rate limiting
- [ ] API versioning
- [ ] Logging and monitoring
- [ ] Docker deployment
- [ ] CI/CD pipeline

---

## Quick Reference

### Run the server:
```bash
uvicorn main:app --reload
```

### Access API docs:
```
http://localhost:8000/docs
```

### Test an endpoint:
```bash
curl -X POST http://localhost:8000/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"pass123"}'
```

### Test with authentication:
```bash
curl http://localhost:8000/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

## Glossary

- **API** - Application Programming Interface (how apps talk to each other)
- **Async/Await** - Non-blocking code execution
- **CRUD** - Create, Read, Update, Delete
- **Dependency** - Function that runs before endpoint
- **Endpoint** - URL that accepts requests
- **JWT** - JSON Web Token (authentication token)
- **OAuth** - Open Authorization (login with Google/Apple/etc)
- **ORM** - Object-Relational Mapping (SQLAlchemy)
- **Schema** - Structure of data (Pydantic)
- **Session** - Database connection
- **Token** - String that proves authentication

---

**Last Updated:** January 2025
**Version:** 1.0