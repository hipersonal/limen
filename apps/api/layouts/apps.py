from django.apps import AppConfig


class LayoutsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "layouts"

    def ready(self):
        # Deployment-specific blocks (docs/INSTANCES.md). Imported here, once
        # the app registry is ready, so instance code may use models.
        from .blocks import load_instance_blocks

        load_instance_blocks()
