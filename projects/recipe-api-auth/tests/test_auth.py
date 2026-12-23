import os
from datetime import datetime, timedelta, timezone

import jwt
import pytest

os.environ["JWT_SECRET"] = "test-secret-that-is-long-enough"
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"

from app import JWT_ALGORITHM, JWT_SECRET, Recipe, User, app, db, hash_password


@pytest.fixture()
def client():
    app.config.update(TESTING=True)

    with app.app_context():
        db.drop_all()
        db.create_all()

        owner = User(
            username="owner",
            password_hash=hash_password("OwnerPass123!"),
            role="user",
        )
        stranger = User(
            username="stranger",
            password_hash=hash_password("StrangerPass123!"),
            role="user",
        )
        admin = User(
            username="admin",
            password_hash=hash_password("AdminPass123!"),
            role="admin",
        )

        db.session.add_all([owner, stranger, admin])
        db.session.commit()

        recipe = Recipe(
            title="Original Recipe",
            is_public=False,
            owner_id=owner.id,
        )
        db.session.add(recipe)
        db.session.commit()

        yield app.test_client(), owner.id, stranger.id, admin.id, recipe.id


def test_cors_allows_configured_frontend_origin(client):
    test_client, _, _, _, _ = client
    response = test_client.get(
        "/health",
        headers={"Origin": "http://localhost:5173"},
    )

    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == "http://localhost:5173"


def test_cors_does_not_allow_unlisted_origin(client):
    test_client, _, _, _, _ = client
    response = test_client.get(
        "/health",
        headers={"Origin": "https://unlisted.example"},
    )

    assert "Access-Control-Allow-Origin" not in response.headers


def test_cors_preflight_allows_authorization_header(client):
    test_client, _, _, _, _ = client
    response = test_client.options(
        "/recipes",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )

    assert response.headers["Access-Control-Allow-Origin"] == "http://localhost:5173"
    allowed_headers = response.headers["Access-Control-Allow-Headers"].lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers


def test_cors_rejects_wildcard_origin_configuration():
    from app import parse_cors_origins

    with pytest.raises(RuntimeError):
        parse_cors_origins("*")


def test_cors_rejects_origins_with_paths():
    from app import parse_cors_origins

    with pytest.raises(RuntimeError):
        parse_cors_origins("https://example.com/app")


def test_cors_accepts_multiple_exact_origins():
    from app import parse_cors_origins

    assert parse_cors_origins(
        "http://localhost:5173, https://frontend.example.com/"
    ) == ["http://localhost:5173", "https://frontend.example.com"]


def auth_header(user_id, username, role, expired=False):
    expiration = datetime.now(timezone.utc) + timedelta(
        minutes=-1 if expired else 10
    )

    token = jwt.encode(
        {
            "user_id": user_id,
            "username": username,
            "role": role,
            "exp": expiration,
        },
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )

    return {"Authorization": f"Bearer {token}"}


def test_missing_token_is_401(client):
    test_client, _, _, _, recipe_id = client
    response = test_client.delete(f"/recipes/{recipe_id}")
    assert response.status_code == 401


def test_expired_token_is_401(client):
    test_client, owner_id, _, _, recipe_id = client
    response = test_client.delete(
        f"/recipes/{recipe_id}",
        headers=auth_header(owner_id, "owner", "user", expired=True),
    )
    assert response.status_code == 401


def test_owner_can_update(client):
    test_client, owner_id, _, _, recipe_id = client
    response = test_client.patch(
        f"/recipes/{recipe_id}",
        headers=auth_header(owner_id, "owner", "user"),
        json={"title": "Owner Updated"},
    )

    assert response.status_code == 200

    with app.app_context():
        recipe = db.session.get(Recipe, recipe_id)
        assert recipe.title == "Owner Updated"


def test_non_owner_gets_403_and_database_stays_unchanged(client):
    test_client, _, stranger_id, _, recipe_id = client

    response = test_client.patch(
        f"/recipes/{recipe_id}",
        headers=auth_header(stranger_id, "stranger", "user"),
        json={"title": "Unauthorized Change"},
    )

    assert response.status_code == 403

    with app.app_context():
        recipe = db.session.get(Recipe, recipe_id)
        assert recipe.title == "Original Recipe"


def test_admin_can_delete_other_users_recipe(client):
    test_client, _, _, admin_id, recipe_id = client

    response = test_client.delete(
        f"/recipes/{recipe_id}",
        headers=auth_header(admin_id, "admin", "admin"),
    )

    assert response.status_code == 200

    with app.app_context():
        assert db.session.get(Recipe, recipe_id) is None
