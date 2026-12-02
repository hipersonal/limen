from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("listings", "0024_listing_categories")]

    operations = [
        migrations.AddField(
            model_name="listing",
            name="owner_paused",
            field=models.BooleanField(default=False),
        ),
    ]
