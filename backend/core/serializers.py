"""API shapes use the frontend's camelCase names and millisecond timestamps."""

from datetime import datetime, timezone

from rest_framework import serializers

from .models import Session, Settings, Task


class MsTimestampField(serializers.Field):
    """datetime <-> milliseconds since epoch (what Date.now() returns)."""

    def to_representation(self, value):
        return int(value.timestamp() * 1000) if value else None

    def to_internal_value(self, data):
        if data is None:
            return None
        try:
            return datetime.fromtimestamp(float(data) / 1000, tz=timezone.utc)
        except (TypeError, ValueError, OverflowError, OSError):
            raise serializers.ValidationError("Millisekundli timestamp kutilgan.")


class SettingsSerializer(serializers.ModelSerializer):
    focus = serializers.FloatField(source="focus_min", min_value=0.1, max_value=600)
    short = serializers.FloatField(source="short_min", min_value=0.1, max_value=600)
    long = serializers.FloatField(source="long_min", min_value=0.1, max_value=600)
    sessionsBeforeLong = serializers.IntegerField(source="sessions_before_long", min_value=1, max_value=20)
    autoStartBreaks = serializers.BooleanField(source="auto_start_breaks")
    autoStartFocus = serializers.BooleanField(source="auto_start_focus")
    dailyGoal = serializers.IntegerField(source="daily_goal", min_value=1, max_value=50)
    volume = serializers.FloatField(min_value=0, max_value=1)
    dim = serializers.FloatField(min_value=0, max_value=0.8)
    ambientVolume = serializers.FloatField(source="ambient_volume", min_value=0, max_value=1)
    updatedAt = MsTimestampField(source="updated_at", read_only=True)

    class Meta:
        model = Settings
        fields = [
            "focus", "short", "long", "sessionsBeforeLong", "autoStartBreaks", "autoStartFocus",
            "dailyGoal", "sound", "volume", "notifications", "background", "dim", "ambient",
            "ambientVolume", "updatedAt",
        ]


class TaskSerializer(serializers.ModelSerializer):
    id = serializers.CharField(max_length=64)
    createdAt = MsTimestampField(source="created_at")
    doneAt = MsTimestampField(source="done_at", required=False, allow_null=True)

    class Meta:
        model = Task
        fields = ["id", "title", "done", "estimate", "spent", "order", "createdAt", "doneAt"]

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Bo'sh bo'lmasin.")
        return value


class SessionSerializer(serializers.ModelSerializer):
    id = serializers.CharField(max_length=64)
    startedAt = MsTimestampField(source="started_at")
    duration = serializers.IntegerField(source="duration_sec", min_value=1)
    # a session may point at a task that was deleted or never synced; keep the id only if it exists
    taskId = serializers.CharField(source="task_id", required=False, allow_null=True, allow_blank=True)
    syncedAt = MsTimestampField(source="synced_at", read_only=True)

    class Meta:
        model = Session
        fields = ["id", "mode", "startedAt", "duration", "taskId", "syncedAt"]
