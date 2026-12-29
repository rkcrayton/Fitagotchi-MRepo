from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum, Float, ForeignKey, Text
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from database import Base
import enum


class AuthProvider(str, enum.Enum):
    """How the user signed up"""
    LOCAL = "local"
    GOOGLE = "google"
    APPLE = "apple"


class WorkoutSource(str, enum.Enum):
    """Where the workout came from"""
    MANUAL = "manual"
    APPLE_HEALTH = "apple_health"


class ExerciseCategory(str, enum.Enum):
    """Categories of exercises"""
    STRENGTH = "strength"
    CARDIO = "cardio"
    FLEXIBILITY = "flexibility"
    SPORTS = "sports"


class User(Base):
    """User account"""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    username = Column(String, unique=True, index=True, nullable=True)
    full_name = Column(String, nullable=True)

    # Authentication
    hashed_password = Column(String, nullable=True)
    auth_provider = Column(Enum(AuthProvider), default=AuthProvider.LOCAL)
    oauth_id = Column(String, nullable=True, index=True)

    # Profile
    profile_picture = Column(String, nullable=True)

    # Status
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    workouts = relationship("Workout", back_populates="user", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<User {self.email}>"


class Exercise(Base):
    """Master list of exercises"""
    __tablename__ = "exercises"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False, index=True)
    category = Column(Enum(ExerciseCategory), nullable=False)
    description = Column(Text, nullable=True)

    # Exercise properties
    is_cardio = Column(Boolean, default=False)  # Cardio uses duration/distance
    is_strength = Column(Boolean, default=False)  # Strength uses sets/reps/weight

    # Measurements this exercise supports
    supports_reps = Column(Boolean, default=False)
    supports_weight = Column(Boolean, default=False)
    supports_duration = Column(Boolean, default=False)
    supports_distance = Column(Boolean, default=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    def __repr__(self):
        return f"<Exercise {self.name}>"


class Workout(Base):
    """A workout session"""
    __tablename__ = "workouts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Workout details
    title = Column(String, nullable=True)  # Optional title like "Morning Workout"
    notes = Column(Text, nullable=True)
    source = Column(Enum(WorkoutSource), default=WorkoutSource.MANUAL)

    # Apple Health specific
    apple_health_id = Column(String, nullable=True, unique=True, index=True)  # UUID from Apple Health

    # Timestamps
    started_at = Column(DateTime(timezone=True), nullable=False)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    user = relationship("User", back_populates="workouts")
    exercises = relationship("WorkoutExercise", back_populates="workout", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Workout {self.id} by User {self.user_id}>"


class WorkoutExercise(Base):
    """An exercise performed in a workout"""
    __tablename__ = "workout_exercises"

    id = Column(Integer, primary_key=True, index=True)
    workout_id = Column(Integer, ForeignKey("workouts.id"), nullable=False)
    exercise_id = Column(Integer, ForeignKey("exercises.id"), nullable=False)

    # Exercise metrics
    sets = Column(Integer, nullable=True)
    reps = Column(Integer, nullable=True)
    weight = Column(Float, nullable=True)  # in kg or lbs
    duration = Column(Integer, nullable=True)  # in seconds
    distance = Column(Float, nullable=True)  # in meters or miles

    # Notes for this specific exercise
    notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    workout = relationship("Workout", back_populates="exercises")
    exercise = relationship("Exercise")

    def __repr__(self):
        return f"<WorkoutExercise {self.exercise_id} in Workout {self.workout_id}>"