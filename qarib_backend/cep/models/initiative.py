from django.conf import settings
from django.db import models

from .organization import Organization


class Initiative(models.Model):
    class Kind(models.TextChoices):
        PROJECT = 'project', 'Project'
        EVENT = 'event', 'Event'

    organization = models.ForeignKey(Organization, on_delete=models.PROTECT, related_name='initiatives')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='created_initiatives')
    kind = models.CharField(max_length=12, choices=Kind.choices)
    title = models.CharField(max_length=160)
    description = models.TextField()
    date = models.DateField()
    time = models.TimeField()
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
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'initiative_feedback'
        ordering = ['-created_at', '-id']
