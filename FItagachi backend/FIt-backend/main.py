from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from contextlib import asynccontextmanager
from config import settings
from database import engine, Base, get_db
from model import User, AuthProvider
from schema import UserCreate, UserLogin, UserResponse, GoogleLogin, Token, RefreshTokenRequest
from auth import hash_password, verify_password
from oauth import verify_google_token
from jwt_handler import create_token_pair, decode_access_token
from dependencies import get_current_user


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Runs when the app starts and shuts down."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✅ Database tables created!")

    yield

    await engine.dispose()
    print("👋 Shutting down...")


app = FastAPI(
    title=settings.APP_NAME,
    debug=settings.DEBUG,
    lifespan=lifespan
)


@app.get("/")
def hello():
    return {"message": f"Hello from {settings.APP_NAME}!"}


@app.get("/health")
def health():
    return {"status": "healthy", "database": "connected"}


# ===== PUBLIC ENDPOINTS =====

@app.post("/register", response_model=Token)
async def register(
        user_data: UserCreate,
        db: AsyncSession = Depends(get_db)
):
    """Register with email/password and get tokens"""
    result = await db.execute(select(User).where(User.email == user_data.email))
    existing_user = result.scalar_one_or_none()

    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    if user_data.username:
        result = await db.execute(select(User).where(User.username == user_data.username))
        existing_username = result.scalar_one_or_none()
        if existing_username:
            raise HTTPException(status_code=400, detail="Username already taken")

    new_user = User(
        email=user_data.email,
        username=user_data.username,
        hashed_password=hash_password(user_data.password),
        auth_provider=AuthProvider.LOCAL
    )

    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    # Create both access and refresh tokens
    tokens = create_token_pair({"user_id": new_user.id, "email": new_user.email})

    return {
        **tokens,
        "user": new_user
    }


@app.post("/login", response_model=Token)
async def login(
        login_data: UserLogin,
        db: AsyncSession = Depends(get_db)
):
    """Login with email/password and get tokens"""
    result = await db.execute(select(User).where(User.email == login_data.email))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if user.auth_provider != AuthProvider.LOCAL:
        raise HTTPException(
            status_code=400,
            detail=f"This account uses {user.auth_provider.value} login"
        )

    if not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # Create both access and refresh tokens
    tokens = create_token_pair({"user_id": user.id, "email": user.email})

    return {
        **tokens,
        "user": user
    }


@app.post("/auth/google", response_model=Token)
async def google_login(
        google_data: GoogleLogin,
        db: AsyncSession = Depends(get_db)
):
    """Sign in with Google and get tokens"""
    user_info = await verify_google_token(google_data.id_token)

    if not user_info:
        raise HTTPException(status_code=401, detail="Invalid Google token")

    result = await db.execute(
        select(User).where(
            User.oauth_id == user_info['oauth_id'],
            User.auth_provider == AuthProvider.GOOGLE
        )
    )
    user = result.scalar_one_or_none()

    if not user:
        result = await db.execute(select(User).where(User.email == user_info['email']))
        existing_email = result.scalar_one_or_none()

        if existing_email:
            raise HTTPException(
                status_code=400,
                detail="Email already registered with different provider"
            )

        user = User(
            email=user_info['email'],
            full_name=user_info.get('full_name'),
            profile_picture=user_info.get('profile_picture'),
            auth_provider=AuthProvider.GOOGLE,
            oauth_id=user_info['oauth_id'],
            hashed_password=None
        )

        db.add(user)
        await db.commit()
        await db.refresh(user)

    # Create both access and refresh tokens
    tokens = create_token_pair({"user_id": user.id, "email": user.email})

    return {
        **tokens,
        "user": user
    }


@app.post("/refresh")
async def refresh_access_token(
        refresh_data: RefreshTokenRequest,
        db: AsyncSession = Depends(get_db)
):
    """
    Get a new access token using a refresh token.
    This lets users stay logged in without entering their password again.
    """
    # Decode the refresh token
    payload = decode_access_token(refresh_data.refresh_token)

    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token"
        )

    # Check if it's actually a refresh token (not an access token)
    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type. Please provide a refresh token."
        )

    # Get user
    user_id = payload.get("user_id")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive"
        )

    # Create new token pair
    tokens = create_token_pair({"user_id": user.id, "email": user.email})

    return {
        **tokens,
        "user": user
    }


# ===== PROTECTED ENDPOINTS =====

@app.get("/me", response_model=UserResponse)
async def get_my_profile(current_user: User = Depends(get_current_user)):
    """
    Get current user's profile.
    🔒 Requires authentication.
    """
    return current_user


@app.put("/me", response_model=UserResponse)
async def update_my_profile(
        username: str = None,
        full_name: str = None,
        current_user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db)
):
    """
    Update current user's profile.
    🔒 Requires authentication.
    """
    if username:
        result = await db.execute(
            select(User).where(
                User.username == username,
                User.id != current_user.id
            )
        )
        existing = result.scalar_one_or_none()
        if existing:
            raise HTTPException(status_code=400, detail="Username already taken")

        current_user.username = username

    if full_name:
        current_user.full_name = full_name

    await db.commit()
    await db.refresh(current_user)

    return current_user


@app.delete("/me")
async def delete_my_account(
        current_user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db)
):
    """
    Delete current user's account.
    🔒 Requires authentication.
    """
    await db.delete(current_user)
    await db.commit()

    return {"message": "Account deleted successfully"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=settings.PORT)