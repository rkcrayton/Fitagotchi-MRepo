"""
Seed the database with common exercises.
Run this once after creating the database.
"""
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from database import AsyncSessionLocal
from model import Exercise, ExerciseCategory

EXERCISES = [
    # Strength - Upper Body
    {"name": "Bench Press", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Chest exercise"},
    {"name": "Push-ups", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "description": "Bodyweight chest exercise"},
    {"name": "Pull-ups", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "description": "Back and arm exercise"},
    {"name": "Shoulder Press", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Shoulder exercise"},
    {"name": "Bicep Curls", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Bicep exercise"},
    {"name": "Tricep Dips", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "description": "Tricep exercise"},

    # Strength - Lower Body
    {"name": "Squats", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Leg exercise"},
    {"name": "Deadlifts", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Full body exercise"},
    {"name": "Lunges", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Leg exercise"},
    {"name": "Leg Press", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Leg exercise"},
    {"name": "Calf Raises", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "supports_weight": True, "description": "Calf exercise"},

    # Strength - Core
    {"name": "Plank", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_duration": True, "description": "Core stability exercise"},
    {"name": "Crunches", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "description": "Ab exercise"},
    {"name": "Sit-ups", "category": ExerciseCategory.STRENGTH, "is_strength": True,
     "supports_reps": True, "description": "Ab exercise"},

    # Cardio
    {"name": "Running", "category": ExerciseCategory.CARDIO, "is_cardio": True,
     "supports_duration": True, "supports_distance": True, "description": "Outdoor or treadmill running"},
    {"name": "Walking", "category": ExerciseCategory.CARDIO, "is_cardio": True,
     "supports_duration": True, "supports_distance": True, "description": "Walking exercise"},
    {"name": "Cycling", "category": ExerciseCategory.CARDIO, "is_cardio": True,
     "supports_duration": True, "supports_distance": True, "description": "Bike riding"},
    {"name": "Swimming", "category": ExerciseCategory.CARDIO, "is_cardio": True,
     "supports_duration": True, "supports_distance": True, "description": "Swimming laps"},
    {"name": "Rowing", "category": ExerciseCategory.CARDIO, "is_cardio": True,
     "supports_duration": True, "supports_distance": True, "description": "Rowing machine"},
    {"name": "Jump Rope", "category": ExerciseCategory.CARDIO, "is_cardio": True,
     "supports_duration": True, "description": "Jumping rope"},

    # Flexibility
    {"name": "Yoga", "category": ExerciseCategory.FLEXIBILITY, "supports_duration": True,
     "description": "Yoga session"},
    {"name": "Stretching", "category": ExerciseCategory.FLEXIBILITY, "supports_duration": True,
     "description": "General stretching"},
]


async def seed_exercises():
    """Add exercises to database"""
    async with AsyncSessionLocal() as db:
        try:
            # Check if exercises already exist
            from sqlalchemy import select
            result = await db.execute(select(Exercise))
            existing = result.scalars().all()

            if existing:
                print(f"✅ Database already has {len(existing)} exercises")
                return

            # Add exercises
            for exercise_data in EXERCISES:
                exercise = Exercise(**exercise_data)
                db.add(exercise)

            await db.commit()
            print(f"✅ Added {len(EXERCISES)} exercises to database!")

        except Exception as e:
            print(f"❌ Error seeding exercises: {e}")
            await db.rollback()


if __name__ == "__main__":
    print("🌱 Seeding exercises...")
    asyncio.run(seed_exercises())