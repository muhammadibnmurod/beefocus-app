from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

User = settings.AUTH_USER_MODEL


class Settings(models.Model):
    """Timer settings, one row per user. Mirrors `Settings` in frontend/src/lib/store.ts."""

    SOUNDS = [(s, s) for s in ("bell", "chime", "digital", "soft", "none")]
    AMBIENTS = [(a, a) for a in ("none", "white", "pink", "brown")]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="timer_settings")
    focus_min = models.FloatField(default=25, validators=[MinValueValidator(0.1), MaxValueValidator(600)])
    short_min = models.FloatField(default=5, validators=[MinValueValidator(0.1), MaxValueValidator(600)])
    long_min = models.FloatField(default=15, validators=[MinValueValidator(0.1), MaxValueValidator(600)])
    sessions_before_long = models.PositiveSmallIntegerField(default=4, validators=[MinValueValidator(1), MaxValueValidator(20)])
    auto_start_breaks = models.BooleanField(default=False)
    auto_start_focus = models.BooleanField(default=False)
    daily_goal = models.PositiveSmallIntegerField(default=8, validators=[MinValueValidator(1), MaxValueValidator(50)])
    sound = models.CharField(max_length=16, choices=SOUNDS, default="bell")
    volume = models.FloatField(default=0.7, validators=[MinValueValidator(0), MaxValueValidator(1)])
    notifications = models.BooleanField(default=True)
    background = models.CharField(max_length=32, default="night")
    dim = models.FloatField(default=0.35, validators=[MinValueValidator(0), MaxValueValidator(0.8)])
    ambient = models.CharField(max_length=16, choices=AMBIENTS, default="none")
    ambient_volume = models.FloatField(default=0.4, validators=[MinValueValidator(0), MaxValueValidator(1)])
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "settings"

    def __str__(self):
        return f"Settings({self.user})"


class Task(models.Model):
    # ids are generated on the client so offline-created tasks keep their id on the server
    id = models.CharField(primary_key=True, max_length=64)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="tasks")
    title = models.CharField(max_length=500)
    done = models.BooleanField(default=False)
    estimate = models.PositiveSmallIntegerField(default=1)
    spent = models.PositiveIntegerField(default=0)
    order = models.IntegerField(default=0)
    created_at = models.DateTimeField()
    done_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["order", "created_at"]

    def __str__(self):
        return self.title


class Session(models.Model):
    MODES = [(m, m) for m in ("focus", "short", "long")]

    id = models.CharField(primary_key=True, max_length=64)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sessions")
    task = models.ForeignKey(Task, null=True, blank=True, on_delete=models.SET_NULL, related_name="sessions")
    mode = models.CharField(max_length=8, choices=MODES, default="focus")
    started_at = models.DateTimeField()
    duration_sec = models.PositiveIntegerField()
    # when the server received it; other devices pull new sessions by this cursor
    synced_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["started_at"]
        indexes = [models.Index(fields=["user", "started_at"])]

    def __str__(self):
        return f"{self.mode} {self.started_at:%Y-%m-%d %H:%M}"
