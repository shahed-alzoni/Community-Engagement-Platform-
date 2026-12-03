from datetime import date as date_value

from django.db.models import Count
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.permissions import BasePermission
from rest_framework.exceptions import ValidationError

from cep.models import Initiative, InitiativeFeedback, User
from cep.serializers.initiative import InitiativeFeedbackSerializer, InitiativeSerializer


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
    return Initiative.objects.select_related('organization').annotate(feedback_count=Count('feedback'))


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
    serializer_class = InitiativeSerializer
    queryset = initiative_queryset()


class CitizenInitiativeFeedbackView(generics.CreateAPIView):
    permission_classes = [IsCitizen]
    serializer_class = InitiativeFeedbackSerializer

    def perform_create(self, serializer):
        initiative = get_object_or_404(Initiative, pk=self.kwargs['pk'])
        serializer.save(initiative=initiative, citizen=self.request.user)


class RepresentativeInitiativeListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAssignedRepresentative]
    serializer_class = InitiativeSerializer

    def get_queryset(self):
        organization_id = self.request.user.active_organization_assignment.organization_id
        return initiative_queryset().filter(organization_id=organization_id)

    def perform_create(self, serializer):
        organization = self.request.user.active_organization_assignment.organization
        serializer.save(organization=organization, created_by=self.request.user)


class RepresentativeInitiativeDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAssignedRepresentative]
    serializer_class = InitiativeSerializer
    http_method_names = ('get', 'put', 'patch', 'delete', 'head', 'options')

    def get_queryset(self):
        organization_id = self.request.user.active_organization_assignment.organization_id
        return initiative_queryset().filter(organization_id=organization_id)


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
