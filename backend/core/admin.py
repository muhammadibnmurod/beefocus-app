from django.contrib import admin

from .models import Session, Settings, Task


@admin.register(Settings)
class SettingsAdmin(admin.ModelAdmin):
    list_display = ["user", "focus_min", "short_min", "long_min", "daily_goal", "updated_at"]


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["title", "done", "estimate", "spent", "order", "created_at"]
    list_filter = ["done"]
    search_fields = ["title"]


@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    list_display = ["started_at", "mode", "duration_sec", "task"]
    list_filter = ["mode"]
