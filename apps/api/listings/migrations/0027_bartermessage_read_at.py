from django.db import migrations, models
from django.db.models import F


def mark_existing_barter_activity_read(apps, schema_editor):
    alias = schema_editor.connection.alias
    for model_name in ("BarterMessage", "BarterEvent"):
        model = apps.get_model("listings", model_name)
        model.objects.using(alias).filter(read_at__isnull=True).update(
            read_at=F("created_at")
        )


class Migration(migrations.Migration):
    dependencies = [
        ("listings", "0026_listingmessage_read_state"),
    ]

    operations = [
        migrations.AddField(
            model_name="bartermessage",
            name="read_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddIndex(
            model_name="bartermessage",
            index=models.Index(
                fields=["transaction", "read_at", "is_hidden"],
                name="barter_msg_unread_idx",
            ),
        ),
        migrations.AddField(
            model_name="barterevent",
            name="read_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(
            mark_existing_barter_activity_read,
            migrations.RunPython.noop,
        ),
        migrations.AddIndex(
            model_name="barterevent",
            index=models.Index(
                fields=["transaction", "read_at", "created_at"],
                name="barter_evt_unread_idx",
            ),
        ),
    ]
