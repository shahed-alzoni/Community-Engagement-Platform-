from datetime import date as date_value, datetime
from pathlib import Path

from django.http import FileResponse
from django.db import transaction
from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.views import APIView
from rest_framework.permissions import BasePermission
from rest_framework.exceptions import ValidationError

from cep.models import Initiative, InitiativeFeedback, User
from cep.serializers.initiative import CitizenInitiativeDetailSerializer, InitiativeFeedbackSerializer, InitiativeSerializer
from cep.serializers.organization_category import IMAGE_SIGNATURES


class IsCitizen(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.role == User.Role.CITIZEN)


class IsAssignedRepresentative(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active
                    and user.role == User.Role.ORGANIZATION_REPRESENTATIVE
                    and getattr(user, 'active_organization_assignment', None))


def initiative_queryset():
    rated = Q(feedback__rating__isnull=False)
    return Initiative.objects.select_related('organization').annotate(
        feedback_count=Count('feedback', distinct=True),
        rating_count=Count('feedback', filter=rated, distinct=True),
        average_rating=Avg('feedback__rating', filter=rated),
    )


class CitizenInitiativeListView(generics.ListAPIView):
    permission_classes = [IsCitizen]
    serializer_class = InitiativeSerializer

    def get_queryset(self):
        queryset = initiative_queryset()
        date = self.request.query_params.get('date')
        location = self.request.query_params.get('location', '').strip()
        if date:
            try:
                queryset = queryset.filter(date=date_value.fromisoformat(date))
            except ValueError as error:
                raise ValidationError({'date': 'Enter a valid date in YYYY-MM-DD format.'}) from error
        if location:
            queryset = queryset.filter(location__icontains=location)
        return queryset


class CitizenInitiativeDetailView(generics.RetrieveAPIView):
    permission_classes = [IsCitizen]
    serializer_class = CitizenInitiativeDetailSerializer
    queryset = initiative_queryset()


class CitizenInitiativeFeedbackView(generics.CreateAPIView):
    permission_classes = [IsCitizen]
    serializer_class = InitiativeFeedbackSerializer

    def perform_create(self, serializer):
        with transaction.atomic():
            initiative = get_object_or_404(Initiative.objects.select_for_update(), pk=self.kwargs['pk'])
            if not initiative.end_date or not initiative.end_time:
                raise ValidationError({'rating': 'This initiative has no confirmed end time yet.'})
            end = timezone.make_aware(
                datetime.combine(initiative.end_date, initiative.end_time), timezone.get_current_timezone(),
            )
            if timezone.now() <= end:
                raise ValidationError({'rating': 'You can rate this initiative after it ends.'})
            if InitiativeFeedback.objects.filter(initiative=initiative, citizen=self.request.user, rating_slot=1).exists():
                raise ValidationError({'rating': 'You already rated this initiative.'})
            serializer.save(initiative=initiative, citizen=self.request.user, rating_slot=1)


class RepresentativeInitiativeListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAssignedRepresentative]
    serializer_class = InitiativeSerializer
    parser_classes = [JSONParser, MultiPartParser]

    def get_queryset(self):
        organization_id = self.request.user.active_organization_assignment.organization_id
        return initiative_queryset().filter(organization_id=organization_id)

    def perform_create(self, serializer):
        organization = self.request.user.active_organization_assignment.organization
        serializer.save(organization=organization, created_by=self.request.user)


class RepresentativeInitiativeDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAssignedRepresentative]
    serializer_class = InitiativeSerializer
    parser_classes = [JSONParser, MultiPartParser]
    http_method_names = ('get', 'put', 'patch', 'delete', 'head', 'options')

    def get_queryset(self):
        organization_id = self.request.user.active_organization_assignment.organization_id
        return initiative_queryset().filter(organization_id=organization_id)


class InitiativeCoverImageView(APIView):
    permission_classes = [IsCitizen | IsAssignedRepresentative]

    def get(self, request, pk):
        queryset = Initiative.objects.all()
        if request.user.role == User.Role.ORGANIZATION_REPRESENTATIVE:
            queryset = queryset.filter(organization_id=request.user.active_organization_assignment.organization_id)
        initiative = get_object_or_404(queryset, pk=pk)
        if not initiative.cover_image:
            from django.http import Http404
            raise Http404
        content_type = IMAGE_SIGNATURES.get(Path(initiative.cover_image.name).suffix.lower(), (None, 'application/octet-stream'))[1]
        response = FileResponse(initiative.cover_image.open('rb'), content_type=content_type)
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response


class RepresentativeInitiativeFeedbackView(generics.ListAPIView):
    permission_classes = [IsAssignedRepresentative]
    serializer_class = InitiativeFeedbackSerializer

    def get_queryset(self):
        organization_id = self.request.user.active_organization_assignment.organization_id
        return InitiativeFeedback.objects.filter(
            initiative_id=self.kwargs['pk'], initiative__organization_id=organization_id,
        ).select_related('citizen')

    def list(self, request, *args, **kwargs):
        organization_id = request.user.active_organization_assignment.organization_id
        get_object_or_404(Initiative, pk=kwargs['pk'], organization_id=organization_id)
        return super().list(request, *args, **kwargs)
