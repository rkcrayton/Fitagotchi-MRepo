from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from model import AuthProvider, WorkoutSource, ExerciseCategory


# ===== USER SCHEMAS =====

class UserCreate(BaseModel):
    """Data we need when someone registers with email/password."""
    email: EmailStr
    password: str
    username: Optional[str] = None


class UserLogin(BaseModel):
    """Data we need when someone logs in with email/password."""
    email: EmailStr
    password: str


class GoogleLogin(BaseModel):
    """Data we need when someone signs in with Google."""
    id_token: str


class RefreshTokenRequest(BaseModel):
    """Data we need to refresh the access token."""
    refresh_token: str


class Token(BaseModel):
    """Response when user logs in/registers."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class UserResponse(BaseModel):
    """Data we send back to the user."""
    id: int
    email: str
    username: Optional[str] = None
    full_name: Optional[str] = None
    profile_picture: Optional[str] = None
    auth_provider: AuthProvider
    is_active: bool

    class Config:
        from_attributes = True


# ===== EXERCISE SCHEMAS =====

class ExerciseCreate(BaseModel):
    """Create a new exercise (admin only, or we'll seed them)"""
    name: str
    category: ExerciseCategory
    description: Optional[str] = None
    is_cardio: bool = False
    is_strength: bool = False
    supports_reps: bool = False
    supports_weight: bool = False
    supports_duration: bool = False
    supports_distance: bool = False


class ExerciseResponse(BaseModel):
    """Exercise data returned to user"""
    id: int
    name: str
    category: ExerciseCategory
    description: Optional[str] = None
    is_cardio: bool
    is_strength: bool
    supports_reps: bool
    supports_weight: bool
    supports_duration: bool
    supports_distance: bool

    class Config:
        from_attributes = True


# ===== WORKOUT SCHEMAS =====

class WorkoutExerciseCreate(BaseModel):
    """Data for adding an exercise to a workout"""
    exercise_id: int
    sets: Optional[int] = None
    reps: Optional[int] = None
    weight: Optional[float] = None
    duration: Optional[int] = None  # seconds
    distance: Optional[float] = None  # meters
    notes: Optional[str] = None


class WorkoutExerciseResponse(BaseModel):
    """Exercise data in a workout"""
    id: int
    exercise_id: int
    exercise: ExerciseResponse
    sets: Optional[int] = None
    reps: Optional[int] = None
    weight: Optional[float] = None
    duration: Optional[int] = None
    distance: Optional[float] = None
    notes: Optional[str] = None

    class Config:
        from_attributes = True


class WorkoutCreate(BaseModel):
    """Create a new workout manually"""
    title: Optional[str] = None
    notes: Optional[str] = None
    started_at: datetime
    ended_at: Optional[datetime] = None
    exercises: List[WorkoutExerciseCreate] = []


class WorkoutResponse(BaseModel):
    """Workout data returned to user"""
    id: int
    user_id: int
    title: Optional[str] = None
    notes: Optional[str] = None
    source: WorkoutSource
    started_at: datetime
    ended_at: Optional[datetime] = None
    created_at: datetime
    exercises: List[WorkoutExerciseResponse] = []

    class Config:
        from_attributes = True


class AppleHealthWorkoutImport(BaseModel):
    """Data from Apple Health workout import"""
    apple_health_id: str  # UUID from Apple Health
    title: Optional[str] = None
    started_at: datetime
    ended_at: datetime
    exercises: List[WorkoutExerciseCreate] = []