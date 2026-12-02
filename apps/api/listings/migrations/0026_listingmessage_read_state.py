from django.db import migrations, models
from django.db.models import F


def mark_existing_messages_read(apps, schema_editor):
    ListingMessage = apps.get_model("listings", "ListingMessage")
    ListingMessage.objects.using(schema_editor.connection.alias).filter(
        read_at__isnull=True
    ).update(read_at=F("created_at"))


class Migration(migrations.Migration):
    dependencies = [("listings", "0025_listing_owner_paused")]

    operations = [
        migrations.AddField(
            model_name="listingmessage",
            name="read_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(mark_existing_messages_read, migrations.RunPython.noop),
        migrations.AddIndex(
            model_name="listingmessage",
            index=models.Index(
                fields=["recipient", "read_at", "is_hidden"],
                name="listing_msg_unread_idx",
            ),
        ),
    ]
