from django.conf import settings
from django.db import models
from uuid import uuid4
from pathlib import Path

from .organization import Organization


def initiative_cover_path(instance, filename):
    return f'initiatives/{instance.organization_id}/covers/{uuid4().hex}{Path(filename).suffix.lower()}'


class Initiative(models.Model):
    class Kind(models.TextChoices):
        INITIATIVE = 'initiative', 'Initiative'
        PROJECT = 'project', 'Project'
        EVENT = 'event', 'Event'

    organization = models.ForeignKey(Organization, on_delete=models.PROTECT, related_name='initiatives')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='created_initiatives')
    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.INITIATIVE)
    title = models.CharField(max_length=160)
    description = models.TextField()
    date = models.DateField()
    time = models.TimeField()
    end_date = models.DateField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    cover_image = models.FileField(upload_to=initiative_cover_path, blank=True)
    location = models.CharField(max_length=255)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'initiatives'
        ordering = ['date', 'time', 'id']


class InitiativeFeedback(models.Model):
    initiative = models.ForeignKey(Initiative, on_delete=models.CASCADE, related_name='feedback')
    citizen = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='initiative_feedback')
    # Legacy text-only feedback has no rating; every new submission requires one.
    rating = models.PositiveSmallIntegerField(null=True, blank=True)
    # Legacy text-only entries remain nullable; rated entries use slot 1 for a portable unique key.
    rating_slot = models.PositiveSmallIntegerField(null=True, blank=True)
    text = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'initiative_feedback'
        ordering = ['-created_at', '-id']
        constraints = [models.CheckConstraint(
            condition=models.Q(rating__gte=1, rating__lte=5) | models.Q(rating__isnull=True),
            name='initiative_feedback_rating_range',
        ), models.CheckConstraint(
            condition=(models.Q(rating__isnull=True, rating_slot__isnull=True)
                       | models.Q(rating__isnull=False, rating_slot=1)),
            name='initiative_feedback_rating_slot_valid',
        ), models.UniqueConstraint(
            fields=['initiative', 'citizen', 'rating_slot'],
            name='initiative_one_rating_per_citizen',
        )]
