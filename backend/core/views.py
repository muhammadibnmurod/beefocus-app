from datetime import datetime, timezone

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Session, Settings, Task
from .serializers import SessionSerializer, SettingsSerializer, TaskSerializer


@api_view(["GET"])
def me(request):
    return Response({"username": request.user.get_username()})


class SettingsView(APIView):
    """GET returns 404 until settings were saved once, so a new device knows to upload its own."""

    def get(self, request):
        obj = get_object_or_404(Settings, user=request.user)
        return Response(SettingsSerializer(obj).data)

    def put(self, request):
        obj = Settings.objects.filter(user=request.user).first()
        ser = SettingsSerializer(obj, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save(user=request.user)
        return Response(ser.data)


def _task_or_conflict(user, task_id):
    """The user's task with this id, or None. Ids are global, so refuse ids owned by someone else."""
    task = Task.objects.filter(pk=task_id).first()
    if task and task.user_id != user.pk:
        raise ValidationError({"id": "Bu id band."})
    return task


class TaskListView(APIView):
    def get(self, request):
        return Response(TaskSerializer(Task.objects.filter(user=request.user), many=True).data)

    def post(self, request):
        """Create a task. Sending an existing id updates it instead, so retries are safe."""
        task = _task_or_conflict(request.user, request.data.get("id"))
        ser = TaskSerializer(task, data=request.data)
        ser.is_valid(raise_exception=True)
        ser.save(user=request.user)
        return Response(ser.data, status=status.HTTP_200_OK if task else status.HTTP_201_CREATED)


class TaskDetailView(APIView):
    def put(self, request, pk):
        """Full update, or create when the task does not exist yet (upsert)."""
        task = _task_or_conflict(request.user, pk)
        ser = TaskSerializer(task, data={**request.data, "id": pk})
        ser.is_valid(raise_exception=True)
        ser.save(user=request.user)
        return Response(ser.data, status=status.HTTP_200_OK if task else status.HTTP_201_CREATED)

    def patch(self, request, pk):
        task = get_object_or_404(Task, pk=pk, user=request.user)
        data = {k: v for k, v in request.data.items() if k != "id"}
        ser = TaskSerializer(task, data=data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)

    def delete(self, request, pk):
        # deleting a task that is already gone is not an error (offline queue may repeat it)
        Task.objects.filter(pk=pk, user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
def reorder_tasks(request):
    ids = request.data.get("ids")
    if not isinstance(ids, list) or not all(isinstance(i, str) for i in ids):
        raise ValidationError({"ids": "Task id'lari ro'yxati kutilgan."})
    position = {task_id: i for i, task_id in enumerate(ids)}
    with transaction.atomic():
        tasks = list(Task.objects.filter(user=request.user, pk__in=ids))
        for t in tasks:
            t.order = position[t.pk]
        Task.objects.bulk_update(tasks, ["order"])
    return Response(TaskSerializer(Task.objects.filter(user=request.user), many=True).data)


def _ms(value, name):
    try:
        return datetime.fromtimestamp(float(value) / 1000, tz=timezone.utc)
    except (ValueError, OverflowError, OSError):
        raise ValidationError({name: "Millisekundli timestamp kutilgan."})


class SessionListView(APIView):
    def get(self, request):
        """?since=<ms> filters by start time, ?syncedAfter=<ms> by when the server received them."""
        qs = Session.objects.filter(user=request.user)
        if since := request.query_params.get("since"):
            qs = qs.filter(started_at__gte=_ms(since, "since"))
        if after := request.query_params.get("syncedAfter"):
            qs = qs.filter(synced_at__gt=_ms(after, "syncedAfter"))
        return Response(SessionSerializer(qs, many=True).data)

    def post(self, request):
        """Accepts one session or a list. Ids that already exist are skipped, so retries are safe."""
        many = isinstance(request.data, list)
        items = request.data if many else [request.data]
        ser = SessionSerializer(data=items, many=True)
        ser.is_valid(raise_exception=True)

        rows = ser.validated_data
        existing = set(Session.objects.filter(pk__in=[r["id"] for r in rows]).values_list("pk", flat=True))
        task_ids = {r.get("task_id") for r in rows if r.get("task_id")}
        own_tasks = set(Task.objects.filter(user=request.user, pk__in=task_ids).values_list("pk", flat=True))

        new = []
        for r in rows:
            if r["id"] in existing:
                continue
            existing.add(r["id"])
            new.append(
                Session(
                    id=r["id"],
                    user=request.user,
                    task_id=r.get("task_id") if r.get("task_id") in own_tasks else None,
                    mode=r["mode"],
                    started_at=r["started_at"],
                    duration_sec=r["duration_sec"],
                )
            )
        Session.objects.bulk_create(new)
        return Response({"created": len(new)}, status=status.HTTP_201_CREATED)
