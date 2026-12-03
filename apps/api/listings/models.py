"""What people post: a listing and its photos.

Photos live in the database, like the brand assets in ``server``: a database
backup is then a complete backup, and the reverse proxy needs no media rule.
``images.process`` bounds every photo (at most 1600 px a side, JPEG), so a
listing costs a few hundred kilobytes at most. A deployment that outgrows that
moves the bytes to object storage behind the same URLs.
"""

from django.conf import settings
from django.db import models
from django.db.models.signals import post_save


class ListingCategory(models.Model):
    """Per-instance public taxonomy; inactive slugs remain for old listings."""

    slug = models.SlugField(max_length=40, unique=True)
    name_es = models.CharField(max_length=80)
    name_en = models.CharField(max_length=80)
    icon = models.CharField(max_length=16, default="📦")
    position = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["position", "pk"]
        verbose_name_plural = "listing categories"

    def __str__(self) -> str:
        return self.slug


class Listing(models.Model):
    class Kind(models.TextChoices):
        GOODS = "goods", "Goods"
        SERVICES = "services", "Services"

    class Mode(models.TextChoices):
        PESOS = "pesos", "Cash"
        TRUEQUE = "trueque", "Barter"
        BOTH = "both", "Both"

    class Availability(models.TextChoices):
        NOW = "now", "Now"
        TODAY = "today", "Today"
        WEEK = "week", "This week"

    class FulfillmentMode(models.TextChoices):
        ONE_TIME = "one_time", "One time"
        ONGOING = "ongoing", "Ongoing"

    class TransactionState(models.TextChoices):
        AVAILABLE = "available", "Available"
        RESERVED = "reserved", "Reserved"
        SOLD = "sold", "Sold"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="listings",
    )
    title = models.CharField(max_length=60)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.GOODS)
    # A slug from ListingCategory. Kept as a string so deactivating a category
    # never destroys or invalidates existing listing history.
    category = models.SlugField(max_length=40)
    categories = models.ManyToManyField(
        ListingCategory, through="ListingCategoryAssignment", related_name="listings"
    )
    tags = models.JSONField(default=list, blank=True)
    mode = models.CharField(max_length=8, choices=Mode.choices)
    # Null when the listing is barter only.
    price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    description = models.CharField(max_length=400, blank=True)
    availability = models.CharField(max_length=8, choices=Availability.choices)
    # How the offer behaves after a completed transaction. Existing listings
    # stay ongoing during migration; new web listings choose a mode explicitly.
    fulfillment_mode = models.CharField(
        max_length=12,
        choices=FulfillmentMode.choices,
        default=FulfillmentMode.ONGOING,
    )
    transaction_state = models.CharField(
        max_length=12,
        choices=TransactionState.choices,
        default=TransactionState.AVAILABLE,
    )
    pickup = models.CharField(max_length=120, blank=True)
    service_details = models.CharField(max_length=240, blank=True)
    # A slug from the server's city catalog, or blank.
    city = models.CharField(max_length=40, blank=True)
    # An approximate point (the area, never the address). Both or neither.
    lng = models.FloatField(null=True, blank=True)
    lat = models.FloatField(null=True, blank=True)
    # Lets an operator hide a listing without deleting the owner's data.
    is_published = models.BooleanField(default=True)
    # Owner-controlled availability is separate from moderation state.
    owner_paused = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["city", "category", "is_published", "-created_at"],
                name="listing_feed_created_idx",
            ),
            models.Index(
                fields=["city", "kind", "category", "is_published", "-created_at"],
                name="listing_kind_feed_idx",
            ),
            models.Index(fields=["city", "lat", "lng"], name="listing_city_geo_idx"),
        ]

    def __str__(self) -> str:
        return self.title


class ListingCategoryAssignment(models.Model):
    """Categories attached to a listing; ``Listing.category`` stays primary."""

    listing = models.ForeignKey(
        Listing, on_delete=models.CASCADE, related_name="category_assignments"
    )
    category = models.ForeignKey(
        ListingCategory, on_delete=models.PROTECT, related_name="assignments"
    )

    class Meta:
        ordering = ["category__position", "category_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["listing", "category"], name="unique_listing_category"
            )
        ]
        indexes = [
            models.Index(fields=["category", "listing"], name="listingcat_lookup_idx")
        ]

    def __str__(self) -> str:
        return f"{self.category_id} on listing {self.listing_id}"


class ListingTag(models.Model):
    """Relational index derived from Listing.tags for aggregation and lookup."""

    listing = models.ForeignKey(
        Listing, on_delete=models.CASCADE, related_name="tag_index"
    )
    tag = models.SlugField(max_length=30)

    class Meta:
        ordering = ["tag", "listing_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["listing", "tag"], name="unique_listing_tag_index"
            )
        ]
        indexes = [
            models.Index(fields=["tag", "listing"], name="listingtag_tag_listing_idx")
        ]

    def __str__(self):
        return f"{self.tag} on listing {self.listing_id}"


def update_listing_tag_index(listing_id: int, tags: list[str]) -> None:
    """Synchronize the query-optimized tag index with the public JSON values."""
    _sync_tag_projection(ListingTag, "listing", listing_id, tags)


def _sync_tag_projection(index_model, relation: str, object_id: int, tags: list[str]):
    desired = (
        {tag for tag in tags if isinstance(tag, str) and 1 <= len(tag) <= 30}
        if isinstance(tags, list)
        else set()
    )
    relation_id = f"{relation}_id"
    existing = set(
        index_model.objects.filter(**{relation_id: object_id}).values_list(
            "tag", flat=True
        )
    )
    if removed := existing - desired:
        index_model.objects.filter(**{relation_id: object_id}, tag__in=removed).delete()
    if added := desired - existing:
        index_model.objects.bulk_create(
            (index_model(**{relation_id: object_id}, tag=tag) for tag in added),
            ignore_conflicts=True,
        )


def _sync_listing_tag_index(sender, instance, created, update_fields=None, **kwargs):
    if created or update_fields is None or "tags" in update_fields:
        update_listing_tag_index(instance.pk, instance.tags or [])


post_save.connect(
    _sync_listing_tag_index,
    sender=Listing,
    dispatch_uid="sync_listing_tag_index",
)


class ListingImage(models.Model):
    listing = models.ForeignKey(
        Listing, on_delete=models.CASCADE, related_name="images"
    )
    # 0 is the cover.
    position = models.PositiveSmallIntegerField()
    data = models.BinaryField()
    content_type = models.CharField(max_length=32)
    width = models.PositiveIntegerField()
    height = models.PositiveIntegerField()
    # Content hash: versions the public URL so clients can cache it forever.
    sha256 = models.CharField(max_length=64)

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(
                fields=["listing", "position"], name="listing_image_position"
            )
        ]

    def __str__(self) -> str:
        return f"Photo {self.position} of listing {self.listing_id}"

    @property
    def version(self) -> str:
        return self.sha256[:12]


class Favorite(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "listing"], name="unique_listing_favorite"
            )
        ]

    def __str__(self):
        return f"Favorite {self.pk}"


class MemberBlock(models.Model):
    """A member-controlled, reversible pause on direct contact between members."""

    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="member_blocks_issued",
    )
    blocked = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="member_blocks_received",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(fields=["blocked", "blocker"], name="member_block_reverse_idx")
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["blocker", "blocked"], name="unique_member_block"
            ),
            models.CheckConstraint(
                condition=~models.Q(blocker=models.F("blocked")),
                name="member_cannot_block_self",
            ),
        ]

    def __str__(self):
        return f"Member {self.blocker_id} silenced member {self.blocked_id}"


class ListingMessage(models.Model):
    listing = models.ForeignKey(Listing, on_delete=models.SET_NULL, null=True)
    listing_title = models.CharField(max_length=60)
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_listing_messages",
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_listing_messages",
    )
    body = models.CharField(max_length=1000)
    is_hidden = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["recipient", "read_at", "is_hidden"],
                name="listing_msg_unread_idx",
            )
        ]

    def __str__(self):
        return f"Message {self.pk}"


class ListingTransaction(models.Model):
    """A bilateral completion report for a listing discussed in Messages."""

    class Status(models.TextChoices):
        PENDING = "pending", "Awaiting buyer confirmation"
        COMPLETED = "completed", "Completed"
        NOT_COMPLETED = "not_completed", "Not completed"
        CANCELLED = "cancelled", "Cancelled by seller"

    listing = models.ForeignKey(
        Listing, on_delete=models.SET_NULL, null=True, related_name="transactions"
    )
    listing_title = models.CharField(max_length=60)
    fulfillment_mode = models.CharField(
        max_length=12, choices=Listing.FulfillmentMode.choices
    )
    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="listing_sales",
    )
    buyer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="listing_purchases",
    )
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.PENDING
    )
    seller_confirmed_at = models.DateTimeField()
    buyer_confirmed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at", "pk"]
        indexes = [
            models.Index(fields=["seller", "status"]),
            models.Index(fields=["buyer", "status"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["listing", "buyer"],
                condition=models.Q(status="pending"),
                name="one_pending_listing_transaction_per_buyer",
            ),
            models.UniqueConstraint(
                fields=["listing"],
                condition=models.Q(status="pending", fulfillment_mode="one_time"),
                name="one_pending_one_time_listing_transaction",
            ),
        ]

    def __str__(self):
        return f"Listing transaction {self.pk}: {self.listing_title}"


class ListingTransactionEvent(models.Model):
    """Append-only, participant-visible history for listing transaction state."""

    class Action(models.TextChoices):
        SELLER_REPORTED = "seller_reported", "Seller reported completion"
        BUYER_CONFIRMED = "buyer_confirmed", "Buyer confirmed completion"
        BUYER_NOT_COMPLETED = "buyer_not_completed", "Buyer reported not completed"
        SELLER_CANCELLED = "seller_cancelled", "Seller cancelled report"

    transaction = models.ForeignKey(
        ListingTransaction, on_delete=models.CASCADE, related_name="events"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="listing_transaction_events",
    )
    actor_name = models.CharField(max_length=150)
    action = models.CharField(max_length=24, choices=Action.choices)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]
        indexes = [
            models.Index(fields=["transaction", "created_at"]),
            models.Index(
                fields=["transaction", "read_at", "created_at"],
                name="listing_txn_event_unread_idx",
            ),
        ]

    def __str__(self):
        return f"Listing transaction event {self.pk}: {self.action}"


class MessageReport(models.Model):
    """Member report of one private message in any supported conversation type."""

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        DISMISSED = "dismissed", "Dismissed"
        ACTIONED = "actioned", "Actioned"
        RESTORED = "restored", "Restored"

    class TargetType(models.TextChoices):
        LISTING = "listing", "Listing inquiry"
        BARTER = "barter", "Barter exchange"
        OPPORTUNITY = "opportunity", "Opportunity request"

    target_type = models.CharField(
        max_length=12, choices=TargetType.choices, default=TargetType.LISTING
    )
    message = models.ForeignKey(
        ListingMessage, on_delete=models.SET_NULL, null=True, blank=True
    )
    barter_message = models.ForeignKey(
        "listings.BarterMessage", on_delete=models.SET_NULL, null=True, blank=True
    )
    opportunity_message = models.ForeignKey(
        "listings.OpportunityMessage", on_delete=models.SET_NULL, null=True, blank=True
    )
    message_id_snapshot = models.PositiveBigIntegerField()
    body_snapshot = models.CharField(max_length=1000)
    sender_name = models.CharField(max_length=150)
    recipient_name = models.CharField(max_length=150)
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="message_reports",
    )
    reason = models.CharField(
        max_length=12,
        choices=[
            ("spam", "Spam"),
            ("misleading", "Misleading"),
            ("prohibited", "Prohibited content"),
            ("privacy", "Privacy concern"),
            ("other", "Other"),
        ],
    )
    details = models.CharField(max_length=500, blank=True)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.OPEN
    )
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_message_reports",
    )
    message_hidden_by_report = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at", "pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["reporter", "target_type", "message_id_snapshot"],
                condition=models.Q(status="open"),
                name="one_open_msg_report_member",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(
                        target_type="listing",
                        message__isnull=False,
                        barter_message__isnull=True,
                        opportunity_message__isnull=True,
                    )
                    | models.Q(
                        target_type="barter",
                        message__isnull=True,
                        barter_message__isnull=False,
                        opportunity_message__isnull=True,
                    )
                    | models.Q(
                        target_type="opportunity",
                        message__isnull=True,
                        barter_message__isnull=True,
                        opportunity_message__isnull=False,
                    )
                ),
                name="message_report_one_target",
            ),
        ]
        indexes = [models.Index(fields=["status", "created_at"])]

    def __str__(self):
        return f"Message report {self.pk}: message {self.message_id_snapshot}"


class MessageReportReview(models.Model):
    report = models.ForeignKey(
        MessageReport, on_delete=models.CASCADE, related_name="reviews"
    )
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    reviewer_name = models.CharField(max_length=150)
    action = models.CharField(
        max_length=8,
        choices=[
            ("hide", "Hide message"),
            ("dismiss", "Dismiss report"),
            ("restore", "Restore message"),
        ],
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]

    def __str__(self):
        return f"Message report review {self.pk}: {self.action}"


class ListingReport(models.Model):
    """A member report and its minimal, auditable moderation outcome."""

    class Reason(models.TextChoices):
        SPAM = "spam", "Spam"
        MISLEADING = "misleading", "Misleading"
        PROHIBITED = "prohibited", "Prohibited content"
        PRIVACY = "privacy", "Privacy concern"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        DISMISSED = "dismissed", "Dismissed"
        ACTIONED = "actioned", "Actioned"
        RESTORED = "restored", "Restored"

    listing = models.ForeignKey(
        Listing, on_delete=models.SET_NULL, null=True, related_name="reports"
    )
    listing_id_snapshot = models.PositiveBigIntegerField()
    listing_title = models.CharField(max_length=60)
    listing_owner_name = models.CharField(max_length=150)
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="listing_reports",
    )
    reason = models.CharField(max_length=12, choices=Reason.choices)
    details = models.CharField(max_length=500, blank=True)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.OPEN
    )
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_listing_reports",
    )
    listing_hidden_by_report = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at", "pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["reporter", "listing_id_snapshot"],
                condition=models.Q(status="open"),
                name="one_open_listing_report_per_member",
            )
        ]
        indexes = [models.Index(fields=["status", "created_at"])]

    def __str__(self):
        return f"Report {self.pk}: listing {self.listing_id_snapshot}"


class ListingReportReview(models.Model):
    class Action(models.TextChoices):
        HIDE = "hide", "Hide listing"
        DISMISS = "dismiss", "Dismiss report"
        RESTORE = "restore", "Restore listing"

    report = models.ForeignKey(
        ListingReport, on_delete=models.CASCADE, related_name="reviews"
    )
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    reviewer_name = models.CharField(max_length=150)
    action = models.CharField(max_length=8, choices=Action.choices)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]

    def __str__(self):
        return f"Report review {self.pk}: {self.action}"


class BarterTransaction(models.Model):
    """Private, auditable negotiation for exchanging two published listings."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending offer"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        CANCELLED = "cancelled", "Cancelled"
        COMPLETED = "completed", "Completed"

    target_listing = models.ForeignKey(
        Listing,
        on_delete=models.SET_NULL,
        null=True,
        related_name="barter_transactions",
    )
    target_title = models.CharField(max_length=60)
    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="barter_requests",
    )
    listing_owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="barter_received",
    )
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.PENDING
    )
    # Distinguishes reservations made by this lifecycle from older accepted
    # exchanges, which predate listing-state integration.
    listings_reserved = models.BooleanField(default=False)
    requester_confirmed_at = models.DateTimeField(null=True, blank=True)
    owner_confirmed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-pk"]
        indexes = [
            models.Index(fields=["requester", "status"]),
            models.Index(fields=["listing_owner", "status"]),
        ]

    def __str__(self):
        return f"Barter transaction {self.pk}: {self.target_title}"


class BarterOffer(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        SUPERSEDED = "superseded", "Superseded"

    transaction = models.ForeignKey(
        BarterTransaction, on_delete=models.CASCADE, related_name="offers"
    )
    proposed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    offered_listing = models.ForeignKey(Listing, on_delete=models.SET_NULL, null=True)
    offered_title = models.CharField(max_length=60)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]

    def __str__(self):
        return f"Barter offer {self.pk}: {self.offered_title}"


class BarterMessage(models.Model):
    transaction = models.ForeignKey(
        BarterTransaction, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    body = models.CharField(max_length=1000)
    is_hidden = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]
        indexes = [
            models.Index(
                fields=["transaction", "read_at", "is_hidden"],
                name="barter_msg_unread_idx",
            )
        ]

    def __str__(self):
        return f"Barter message {self.pk}"


class BarterEvent(models.Model):
    """Append-only record of a barter offer or lifecycle transition."""

    class Action(models.TextChoices):
        OFFER_CREATED = "offer_created", "Offer created"
        COUNTEROFFER = "counteroffer", "Counteroffer"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        CANCELLED = "cancelled", "Cancelled"
        COMPLETION_CONFIRMED = "completion_confirmed", "Completion confirmed"

    transaction = models.ForeignKey(
        BarterTransaction, on_delete=models.CASCADE, related_name="events"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="barter_events",
    )
    actor_name = models.CharField(max_length=150)
    action = models.CharField(max_length=24, choices=Action.choices)
    from_status = models.CharField(max_length=12, blank=True, default="")
    to_status = models.CharField(max_length=12)
    offer = models.ForeignKey(
        BarterOffer, on_delete=models.SET_NULL, null=True, blank=True
    )
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]
        indexes = [
            models.Index(fields=["transaction", "created_at"]),
            models.Index(
                fields=["transaction", "read_at", "created_at"],
                name="barter_evt_unread_idx",
            ),
        ]

    def __str__(self):
        return f"Barter event {self.pk}: {self.action}"


class MarketNeed(models.Model):
    """A time-bounded request for a good or service from the local network."""

    class Kind(models.TextChoices):
        GOODS = "goods", "Goods"
        SERVICES = "services", "Services"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        CLOSED = "closed", "Closed"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="market_needs"
    )
    title = models.CharField(max_length=80)
    description = models.CharField(max_length=500, blank=True)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.GOODS)
    # Accepted compensation mode. Historical needs default to either option.
    mode = models.CharField(
        max_length=8, choices=Listing.Mode.choices, default=Listing.Mode.BOTH
    )
    category = models.SlugField(max_length=40)
    tags = models.JSONField(default=list, blank=True)
    city = models.CharField(max_length=40, blank=True)
    # Exact point is private to the owner and matching service.
    lng = models.FloatField(null=True, blank=True)
    lat = models.FloatField(null=True, blank=True)
    radius_km = models.PositiveSmallIntegerField(default=5)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.OPEN)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(fields=["status", "city", "category", "expires_at"]),
            models.Index(fields=["owner", "created_at"]),
        ]

    def __str__(self):
        return self.title


class MarketNeedTag(models.Model):
    """Relational index derived from MarketNeed.tags for matching."""

    need = models.ForeignKey(
        MarketNeed, on_delete=models.CASCADE, related_name="tag_index"
    )
    tag = models.SlugField(max_length=30)

    class Meta:
        ordering = ["tag", "need_id"]
        constraints = [
            models.UniqueConstraint(fields=["need", "tag"], name="unique_need_tag_pair")
        ]
        indexes = [models.Index(fields=["tag", "need"], name="needtag_lookup_idx")]

    def __str__(self):
        return f"{self.tag} on need {self.need_id}"


def update_market_need_tag_index(need_id: int, tags: list[str]) -> None:
    _sync_tag_projection(MarketNeedTag, "need", need_id, tags)


def _sync_market_need_tag_index(
    sender, instance, created, update_fields=None, **kwargs
):
    if created or update_fields is None or "tags" in update_fields:
        update_market_need_tag_index(instance.pk, instance.tags or [])


post_save.connect(
    _sync_market_need_tag_index,
    sender=MarketNeed,
    dispatch_uid="sync_market_need_tag_index",
)


class MemberCapacity(models.Model):
    """A member's private, explicit declaration of goods or services offered."""

    class Kind(models.TextChoices):
        GOODS = "goods", "Goods"
        SERVICES = "services", "Services"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="market_capacities",
    )
    title = models.CharField(max_length=80)
    description = models.CharField(max_length=500, blank=True)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.GOODS)
    # The provider can offer the capacity for cash, barter, or either.
    mode = models.CharField(
        max_length=8, choices=Listing.Mode.choices, default=Listing.Mode.BOTH
    )
    category = models.SlugField(max_length=40)
    tags = models.JSONField(default=list, blank=True)
    city = models.CharField(max_length=40, blank=True)
    lng = models.FloatField(null=True, blank=True)
    lat = models.FloatField(null=True, blank=True)
    radius_km = models.PositiveSmallIntegerField(default=5)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(fields=["is_active", "city", "category", "kind"]),
        ]

    def __str__(self):
        return self.title


class MemberCapacityTag(models.Model):
    """Relational index derived from MemberCapacity.tags for matching."""

    capacity = models.ForeignKey(
        MemberCapacity, on_delete=models.CASCADE, related_name="tag_index"
    )
    tag = models.SlugField(max_length=30)

    class Meta:
        ordering = ["tag", "capacity_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["capacity", "tag"], name="unique_capacity_tag_pair"
            )
        ]
        indexes = [
            models.Index(fields=["tag", "capacity"], name="capacitytag_lookup_idx")
        ]

    def __str__(self):
        return f"{self.tag} on capacity {self.capacity_id}"


def update_member_capacity_tag_index(capacity_id: int, tags: list[str]) -> None:
    _sync_tag_projection(MemberCapacityTag, "capacity", capacity_id, tags)


def _sync_member_capacity_tag_index(
    sender, instance, created, update_fields=None, **kwargs
):
    if created or update_fields is None or "tags" in update_fields:
        update_member_capacity_tag_index(instance.pk, instance.tags or [])


post_save.connect(
    _sync_member_capacity_tag_index,
    sender=MemberCapacity,
    dispatch_uid="sync_member_capacity_tag_index",
)


class MarketInterest(models.Model):
    """A member's private, opt-in filter for new local offers."""

    class Kind(models.TextChoices):
        GOODS = "goods", "Goods"
        SERVICES = "services", "Services"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="market_interests",
    )
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.GOODS)
    # Offer modes the member wants to hear about; both accepts either.
    mode = models.CharField(
        max_length=8, choices=Listing.Mode.choices, default=Listing.Mode.BOTH
    )
    category = models.SlugField(max_length=40)
    tags = models.JSONField(default=list, blank=True)
    city = models.CharField(max_length=40, blank=True)
    # Private center chosen by the member; matching compares public grid cells.
    lng = models.FloatField(null=True, blank=True)
    lat = models.FloatField(null=True, blank=True)
    radius_km = models.PositiveSmallIntegerField(default=5)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(fields=["is_active", "city", "category", "kind"]),
            models.Index(fields=["owner", "created_at"]),
        ]

    def __str__(self):
        return f"{self.kind} interest: {self.category} ({self.owner_id})"


class MarketInterestTag(models.Model):
    """Relational index derived from MarketInterest.tags for matching."""

    interest = models.ForeignKey(
        MarketInterest, on_delete=models.CASCADE, related_name="tag_index"
    )
    tag = models.SlugField(max_length=30)

    class Meta:
        ordering = ["tag", "interest_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["interest", "tag"], name="unique_interest_tag_pair"
            )
        ]
        indexes = [
            models.Index(fields=["tag", "interest"], name="interesttag_lookup_idx")
        ]

    def __str__(self):
        return f"{self.tag} on interest {self.interest_id}"


def update_market_interest_tag_index(interest_id: int, tags: list[str]) -> None:
    """Synchronize the query-optimized index with the private JSON tags."""
    _sync_tag_projection(MarketInterestTag, "interest", interest_id, tags)


def _sync_market_interest_tag_index(
    sender, instance, created, update_fields=None, **kwargs
):
    if created or update_fields is None or "tags" in update_fields:
        update_market_interest_tag_index(instance.pk, instance.tags or [])


post_save.connect(
    _sync_market_interest_tag_index,
    sender=MarketInterest,
    dispatch_uid="sync_market_interest_tag_index",
)


class OpportunityNotice(models.Model):
    """Private, deduplicated notice for a need or one or more offer sources."""

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="opportunity_notices",
    )
    need = models.ForeignKey(
        MarketNeed, on_delete=models.CASCADE, null=True, blank=True
    )
    listing = models.ForeignKey(
        Listing, on_delete=models.CASCADE, null=True, blank=True
    )
    push_offer = models.ForeignKey(
        "CommunityPushOffer", on_delete=models.CASCADE, null=True, blank=True
    )
    is_interest_offer = models.BooleanField(default=False)
    is_community_offer = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    dismissed_at = models.DateTimeField(null=True, blank=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["recipient", "need"],
                condition=models.Q(need__isnull=False),
                name="unique_need_notice_recipient",
            ),
            models.UniqueConstraint(
                fields=["recipient", "listing"],
                condition=models.Q(listing__isnull=False),
                name="unique_listing_notice_recipient",
            ),
            models.UniqueConstraint(
                fields=["recipient", "push_offer"],
                condition=models.Q(push_offer__isnull=False),
                name="unique_push_offer_notice_recipient",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(need__isnull=False, listing__isnull=True, push_offer__isnull=True)
                    | models.Q(need__isnull=True, listing__isnull=False, push_offer__isnull=True)
                    | models.Q(need__isnull=True, listing__isnull=True, push_offer__isnull=False)
                ),
                name="opportunity_notice_one_source",
            ),
        ]
        indexes = [
            models.Index(fields=["recipient", "read_at", "-created_at"]),
            models.Index(fields=["recipient", "delivered_at", "-created_at"]),
        ]

    def __str__(self):
        return f"Opportunity notice {self.pk}"


class OpportunityPreference(models.Model):
    """Member opt-ins for matching and private offer notifications."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="opportunity_preferences",
    )
    receive_listing_matches = models.BooleanField(default=False)
    receive_offers = models.BooleanField(default=False)
    receive_community_offers = models.BooleanField(default=False)
    community_offer_radius_km = models.PositiveSmallIntegerField(default=5)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Opportunity preferences for user {self.user_id}"


class CommunityPushOffer(models.Model):
    """An intentional offer sent to members whose private interests match."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        CLOSED = "closed", "Closed"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="community_push_offers",
    )
    listing = models.ForeignKey(
        Listing,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="community_push_offers",
    )
    title = models.CharField(max_length=80)
    description = models.CharField(max_length=500, blank=True)
    kind = models.CharField(max_length=8, choices=Listing.Kind.choices, default=Listing.Kind.GOODS)
    mode = models.CharField(max_length=8, choices=Listing.Mode.choices, default=Listing.Mode.BOTH)
    price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    category = models.SlugField(max_length=40)
    tags = models.JSONField(default=list, blank=True)
    city = models.CharField(max_length=40, blank=True)
    lng = models.FloatField(null=True, blank=True)
    lat = models.FloatField(null=True, blank=True)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [models.Index(fields=["owner", "created_at"])]

    def __str__(self):
        return self.title


class OpportunityMessage(models.Model):
    """Private member conversation attached to a matched market need."""

    need = models.ForeignKey(
        MarketNeed, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_opportunity_messages",
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_opportunity_messages",
    )
    reply_to = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True
    )
    body = models.CharField(max_length=1000)
    is_hidden = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]
        indexes = [
            models.Index(fields=["need", "created_at"]),
            models.Index(fields=["sender", "created_at"]),
            models.Index(
                fields=["recipient", "read_at", "is_hidden"],
                name="op_msg_unread_idx",
            ),
        ]

    def __str__(self):
        return f"Opportunity message {self.pk}"
