CREDS = {"email": "Ada@Example.com", "password": "s3cret-pass"}


def _register_and_login(client):
    assert client.post("/auth/register", json=CREDS).status_code == 201
    res = client.post("/auth/login", json=CREDS)
    assert res.status_code == 200
    return res.json()["access_token"]


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_register_normalizes_email_and_hides_password(client):
    res = client.post("/auth/register", json=CREDS)
    assert res.status_code == 201
    body = res.json()
    assert body["email"] == "ada@example.com"
    assert "password" not in body and "password_hash" not in body


def test_register_duplicate_email(client):
    client.post("/auth/register", json=CREDS)
    assert client.post("/auth/register", json=CREDS).status_code == 409


def test_register_short_password_rejected(client):
    res = client.post("/auth/register", json={"email": "a@b.com", "password": "short"})
    assert res.status_code == 422


def test_login_wrong_password(client):
    client.post("/auth/register", json=CREDS)
    res = client.post("/auth/login", json={**CREDS, "password": "wrong-password"})
    assert res.status_code == 401


def test_me_requires_token(client):
    assert client.get("/me").status_code == 401


def test_me_with_token(client):
    token = _register_and_login(client)
    res = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["email"] == "ada@example.com"


def test_refresh_uses_cookie_and_rejects_access_token(client):
    _register_and_login(client)
    res = client.post("/auth/refresh")  # cookie httpOnly conservé par le client
    assert res.status_code == 200
    assert res.json()["access_token"]


def test_refresh_without_cookie(client):
    assert client.post("/auth/refresh").status_code == 401


def test_access_token_cannot_be_used_as_refresh(client):
    token = _register_and_login(client)
    client.cookies.clear()
    client.cookies.set("refresh_token", token, path="/auth")
    assert client.post("/auth/refresh").status_code == 401
