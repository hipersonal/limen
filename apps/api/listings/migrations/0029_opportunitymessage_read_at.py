from django.db import migrations, models
from django.db.models import F


def mark_existing_opportunity_messages_read(apps, schema_editor):
    alias = schema_editor.connection.alias
    message = apps.get_model("listings", "OpportunityMessage")
    message.objects.using(alias).filter(read_at__isnull=True).update(
        read_at=F("created_at")
    )


class Migration(migrations.Migration):
    dependencies = [
        ("listings", "0028_opportunity_exchange_modes"),
    ]

    operations = [
        migrations.AddField(
            model_name="opportunitymessage",
            name="read_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(
            mark_existing_opportunity_messages_read,
            migrations.RunPython.noop,
        ),
        migrations.AddIndex(
            model_name="opportunitymessage",
            index=models.Index(
                fields=["recipient", "read_at", "is_hidden"],
                name="op_msg_unread_idx",
            ),
        ),
    ]
