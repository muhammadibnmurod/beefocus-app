from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Session, Task

NOW = 1_765_000_000_000  # ms


class ApiTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user("me", password="pass12345")
        self.other = User.objects.create_user("other", password="pass12345")
        r = self.client.post("/api/auth/token/", {"username": "me", "password": "pass12345"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")

    def task(self, **kw):
        return {"id": "t1", "title": "Yozish", "done": False, "estimate": 2, "spent": 0, "order": 0,
                "createdAt": NOW, "doneAt": None, **kw}

    def test_requires_auth(self):
        self.client.credentials()
        self.assertEqual(self.client.get("/api/tasks/").status_code, 401)

    def test_bad_login(self):
        self.client.credentials()
        r = self.client.post("/api/auth/token/", {"username": "me", "password": "x"}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_me(self):
        self.assertEqual(self.client.get("/api/auth/me/").data, {"username": "me"})

    def test_settings_404_then_put(self):
        self.assertEqual(self.client.get("/api/settings/").status_code, 404)
        r = self.client.put("/api/settings/", {"focus": 50, "autoStartBreaks": True}, format="json")
        self.assertEqual(r.status_code, 200)
        r = self.client.get("/api/settings/")
        self.assertEqual(r.data["focus"], 50)
        self.assertTrue(r.data["autoStartBreaks"])
        self.assertEqual(r.data["short"], 5)
        self.assertEqual(self.client.put("/api/settings/", {"dim": 2}, format="json").status_code, 400)

    def test_task_upsert_and_timestamps(self):
        r = self.client.put("/api/tasks/t1/", self.task(), format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["createdAt"], NOW)
        r = self.client.put("/api/tasks/t1/", self.task(title="Yangi", done=True, doneAt=NOW + 5), format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(Task.objects.get().title, "Yangi")
        self.assertEqual(r.data["doneAt"], NOW + 5)
        # POST with an existing id is an update, not a duplicate
        r = self.client.post("/api/tasks/", self.task(spent=3), format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(Task.objects.get().spent, 3)

    def test_task_patch_delete_idempotent(self):
        self.client.post("/api/tasks/", self.task(), format="json")
        r = self.client.patch("/api/tasks/t1/", {"title": "  Boshqa "}, format="json")
        self.assertEqual(r.data["title"], "Boshqa")
        self.assertEqual(self.client.delete("/api/tasks/t1/").status_code, 204)
        self.assertEqual(self.client.delete("/api/tasks/t1/").status_code, 204)
        self.assertEqual(self.client.patch("/api/tasks/t1/", {"title": "x"}, format="json").status_code, 404)

    def test_task_of_other_user_is_hidden_and_protected(self):
        Task.objects.create(id="x", user=self.other, title="Sir", created_at="2026-01-01T00:00Z")
        self.assertEqual(self.client.get("/api/tasks/").data, [])
        self.assertEqual(self.client.put("/api/tasks/x/", self.task(id="x"), format="json").status_code, 400)
        self.client.delete("/api/tasks/x/")
        self.assertTrue(Task.objects.filter(id="x").exists())

    def test_reorder(self):
        for i in ("a", "b", "c"):
            self.client.post("/api/tasks/", self.task(id=i), format="json")
        r = self.client.post("/api/tasks/reorder/", {"ids": ["c", "a", "b"]}, format="json")
        self.assertEqual([t["id"] for t in r.data], ["c", "a", "b"])

    def test_sessions_bulk_idempotent(self):
        self.client.post("/api/tasks/", self.task(), format="json")
        batch = [
            {"id": "s1", "mode": "focus", "startedAt": NOW, "duration": 1500, "taskId": "t1"},
            {"id": "s2", "mode": "focus", "startedAt": NOW + 1, "duration": 1500, "taskId": "gone"},
        ]
        self.assertEqual(self.client.post("/api/sessions/", batch, format="json").data["created"], 2)
        self.assertEqual(self.client.post("/api/sessions/", batch, format="json").data["created"], 0)
        single = {"id": "s3", "mode": "focus", "startedAt": NOW + 2, "duration": 60}
        self.assertEqual(self.client.post("/api/sessions/", single, format="json").data["created"], 1)
        data = self.client.get("/api/sessions/").data
        self.assertEqual([s["taskId"] for s in data], ["t1", None, None])
        self.assertEqual(len(self.client.get(f"/api/sessions/?since={NOW + 1}").data), 2)
        cursor = max(s["syncedAt"] for s in data)
        self.client.post("/api/sessions/", {"id": "s4", "mode": "focus", "startedAt": NOW - 99, "duration": 60}, format="json")
        ids = [s["id"] for s in self.client.get(f"/api/sessions/?syncedAfter={cursor}").data]
        self.assertIn("s4", ids)
        self.assertNotIn("s1", ids)
        # deleting the task keeps the session
        self.client.delete("/api/tasks/t1/")
        self.assertEqual(Session.objects.count(), 4)
