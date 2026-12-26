from django.urls import path
from .views import LoadDemoWorkspaceView, OneClickDemoLoginView

urlpatterns = [
    path("load/", LoadDemoWorkspaceView.as_view(), name="demo-load"),
    path("enter/", OneClickDemoLoginView.as_view(), name="demo-enter"),
]
