from httpx import AsyncClient
from typing import Optional, Dict, Any


async def verify_google_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Verify a Google ID token and return user info.
    This is for mobile apps that send us the token directly.
    """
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