"""Clear one user's TOTP enrollment from the server's own shell.

The way back in for an operator who lost their authenticator and has nobody
to ask. Django admin's reset action needs a staff user who can still pass
their own second factor; on a deployment with one operator that is the person
who is locked out. Shell access to the server is the proof of identity here.

The password is untouched: at their next sign-in the user enters it as usual
and is taken through enrollment again.
"""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from accounts import security


class Command(BaseCommand):
    help = (
        "Clear a user's TOTP enrollment so they set up a new authenticator at "
        "their next sign-in. For an operator who is locked out."
    )

    def add_arguments(self, parser):
        parser.add_argument("identifier", help="The user's email address or username.")

    def handle(self, *args, **options):
        User = get_user_model()
        identifier = options["identifier"].strip()
        # Same lookup as the sign-in form: email in any case, else username.
        user = (
            User.objects.filter(email__iexact=identifier).first()
            or User.objects.filter(username=identifier).first()
        )
        if user is None:
            raise CommandError(f"No user with the email or username {identifier!r}.")

        security.reset_totp_enrollment(User.objects.filter(pk=user.pk))
        self.stdout.write(
            self.style.SUCCESS(
                f"Cleared TOTP enrollment for {user.email or user.username}. "
                "They set up a new authenticator at their next sign-in."
            )
        )
