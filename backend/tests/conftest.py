import pytest
from fastapi.testclient import TestClient

from app.api import deps
from app.main import app
from app.repositories.json_store import Store


@pytest.fixture()
def store(tmp_path):
    deps.holder.store = Store(tmp_path / "db.json")
    deps._hits.clear()
    return deps.holder.store


@pytest.fixture()
def client(store):
    return TestClient(app)


class Actor:
    """A device: carries a token and talks to the API as one member of one trip."""

    def __init__(self, client, token, trip_id=None, member_id=None):
        self.c, self.token, self.trip_id, self.member_id = client, token, trip_id, member_id

    @property
    def h(self):
        return {"Authorization": f"Bearer {self.token}"}

    def get(self, url, **kw):
        return self.c.get(url, headers=self.h, **kw)

    def post(self, url, json=None, headers=None, **kw):
        return self.c.post(url, json=json, headers={**self.h, **(headers or {})}, **kw)

    def put(self, url, json=None):
        return self.c.put(url, json=json, headers=self.h)

    def patch(self, url, json=None):
        return self.c.patch(url, json=json, headers=self.h)

    def delete(self, url):
        return self.c.delete(url, headers=self.h)


@pytest.fixture()
def make_trip(client):
    def _make(owner_name="Svnit", others=("Archana", "Guru", "Mithun", "Guruvidhya"), name="Beach Night"):
        r = client.post("/api/trips", json={"name": name, "your_name": owner_name})
        assert r.status_code == 201, r.text
        j = r.json()
        owner = Actor(client, j["token"], j["trip"]["id"], j["member_id"])
        invite = j["trip"]["invite_token"]
        people = {owner_name: owner}
        for n in others:
            jr = client.post(f"/api/join/{invite}", json={"name": n}).json()
            people[n] = Actor(client, jr["token"], jr["trip_id"], jr["member_id"])
        return people, invite

    return _make
