from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

urlpatterns = [
    path("auth/token/", TokenObtainPairView.as_view()),
    path("auth/token/refresh/", TokenRefreshView.as_view()),
    path("auth/me/", views.me),
    path("settings/", views.SettingsView.as_view()),
    path("tasks/", views.TaskListView.as_view()),
    path("tasks/reorder/", views.reorder_tasks),
    path("tasks/<str:pk>/", views.TaskDetailView.as_view()),
    path("sessions/", views.SessionListView.as_view()),
]
