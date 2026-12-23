import pytest

from app import create_app, db


@pytest.fixture()
def client():
    app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": "sqlite://",
            "JWT_SECRET": "test-secret",
            "JWT_EXP_MINUTES": 60,
            "CORS_ORIGINS": ["http://localhost:5173"],
            "APP_ENV": "test",
        }
    )

    with app.app_context():
        db.drop_all()
        db.create_all()

    with app.test_client() as test_client:
        yield test_client

    with app.app_context():
        db.session.remove()
        db.drop_all()


def register_and_login(client, name, email):
    response = client.post(
        "/auth/register",
        json={"name": name, "email": email, "password": "password123"},
    )
    assert response.status_code == 201

    response = client.post(
        "/auth/login",
        json={"email": email, "password": "password123"},
    )
    assert response.status_code == 200
    token = response.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_authentication(client):
    assert client.get("/health").status_code == 200

    headers = register_and_login(client, "Taylor", "taylor@example.com")
    profile = client.get("/auth/me", headers=headers)
    assert profile.status_code == 200
    assert profile.get_json()["user"]["email"] == "taylor@example.com"


def test_task_crud_and_owner_isolation(client):
    owner_headers = register_and_login(client, "Owner", "owner@example.com")
    other_headers = register_and_login(client, "Other", "other@example.com")

    created = client.post(
        "/tasks",
        headers=owner_headers,
        json={"title": "Finish deployment", "description": "Connect the API."},
    )
    assert created.status_code == 201
    task = created.get_json()["task"]
    task_id = task["id"]

    listed = client.get("/tasks", headers=owner_headers)
    assert listed.status_code == 200
    assert listed.get_json()["total"] == 1

    details = client.get(f"/tasks/{task_id}", headers=owner_headers)
    assert details.status_code == 200
    assert details.get_json()["task"]["title"] == "Finish deployment"

    updated = client.put(
        f"/tasks/{task_id}",
        headers=owner_headers,
        json={"title": "Deployment complete", "description": "API is connected."},
    )
    assert updated.status_code == 200
    assert updated.get_json()["task"]["title"] == "Deployment complete"

    completed = client.patch(
        f"/tasks/{task_id}",
        headers=owner_headers,
        json={"completed": True},
    )
    assert completed.status_code == 200
    assert completed.get_json()["task"]["completed"] is True

    # A task owned by another account is not disclosed.
    assert client.get(f"/tasks/{task_id}", headers=other_headers).status_code == 404
    assert client.put(
        f"/tasks/{task_id}",
        headers=other_headers,
        json={"title": "Not mine", "description": ""},
    ).status_code == 404
    assert client.delete(f"/tasks/{task_id}", headers=other_headers).status_code == 404

    deleted = client.delete(f"/tasks/{task_id}", headers=owner_headers)
    assert deleted.status_code == 204


def test_validation_and_auth_errors(client):
    assert client.get("/tasks").status_code == 401

    invalid_registration = client.post(
        "/auth/register",
        json={"name": "Taylor", "email": "bad-email", "password": "short"},
    )
    assert invalid_registration.status_code == 400

    headers = register_and_login(client, "Taylor", "taylor@example.com")
    missing_title = client.post("/tasks", headers=headers, json={"title": "  "})
    assert missing_title.status_code == 400

    invalid_completion = client.post(
        "/tasks",
        headers=headers,
        json={"title": "Valid task", "description": ""},
    )
    assert invalid_completion.status_code == 201
    task_id = invalid_completion.get_json()["task"]["id"]

    response = client.patch(
        f"/tasks/{task_id}",
        headers=headers,
        json={"completed": "yes"},
    )
    assert response.status_code == 400

    bad_login = client.post(
        "/auth/login",
        json={"email": "taylor@example.com", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401
