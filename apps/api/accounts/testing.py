"""Helpers for tests that need a signed-in operator."""

from . import security


def force_sign_in(client, user) -> None:
    """Sign ``user`` in as if both factors had passed, without the round trips.

    Use this where a test is about what a signed-in user may do. ``client.
    force_login`` alone gives a Django session nobody passed TOTP for, which
    the API and Django admin refuse; keep that for tests of the refusal.
    """
    client.force_login(user)
    session = client.session
    session[security.MFA_USER_KEY] = user.pk
    session.save()
