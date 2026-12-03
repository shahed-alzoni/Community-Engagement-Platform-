from datetime import date, time

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from cep.models import Initiative, InitiativeFeedback, Organization, OrganizationRepresentativeAssignment, User


class InitiativeApiTests(APITestCase):
    def setUp(self):
        self.water = Organization.objects.create(name='Water')
        self.roads = Organization.objects.create(name='Roads')
        self.rep = User.objects.create_user(email='water@example.com', full_name='Water Representative', phone_number='0990000201', password='SafePassword!2026', role=User.Role.ORGANIZATION_REPRESENTATIVE)
        self.other_rep = User.objects.create_user(email='roads@example.com', full_name='Roads Representative', phone_number='0990000202', password='SafePassword!2026', role=User.Role.ORGANIZATION_REPRESENTATIVE)
        self.citizen = User.objects.create_user(email='citizen@example.com', full_name='Citizen', phone_number='0990000203', password='SafePassword!2026')
        self.admin = User.objects.create_superuser(email='admin@example.com', full_name='Admin', phone_number='0990000204', password='SafePassword!2026')
        OrganizationRepresentativeAssignment.objects.create(representative=self.rep, organization=self.water)
        OrganizationRepresentativeAssignment.objects.create(representative=self.other_rep, organization=self.roads)
        self.payload = {'kind': 'event', 'title': 'Water workshop', 'description': 'Learn water conservation',
                        'date': '2026-12-10', 'time': '10:30:00', 'location': 'Damascus',
                        'latitude': '33.513800', 'longitude': '36.276500'}

    def login_as(self, user):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {AccessToken.for_user(user)}')

    def create_initiative(self, user=None, organization=None):
        return Initiative.objects.create(organization=organization or self.water, created_by=user or self.rep,
                                         kind='event', title='Water workshop', description='Learn water conservation',
                                         date=date(2026, 12, 10), time=time(10, 30), location='Damascus')

    def test_representative_creates_only_for_assigned_organization(self):
        self.login_as(self.rep)
        response = self.client.post(reverse('cep:representative-initiatives'), {**self.payload, 'organization': self.roads.pk}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Initiative.objects.get().organization, self.water)
        self.assertEqual(Initiative.objects.get().created_by, self.rep)
        self.assertEqual(response.data['organization_name'], 'Water')

    def test_citizen_can_filter_and_view_but_not_manage(self):
        initiative = self.create_initiative()
        self.login_as(self.citizen)
        response = self.client.get(reverse('cep:citizen-initiatives'), {'date': '2026-12-10', 'location': 'damas'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(self.client.get(reverse('cep:citizen-initiative-detail', args=[initiative.pk])).status_code, 200)
        self.assertEqual(self.client.post(reverse('cep:representative-initiatives'), self.payload, format='json').status_code, 403)
        self.assertEqual(len(self.client.get(reverse('cep:citizen-initiatives'), {'location': 'Aleppo'}).data), 0)
        self.assertEqual(self.client.get(reverse('cep:citizen-initiatives'), {'date': 'not-a-date'}).status_code, 400)

    def test_other_organization_cannot_edit_delete_or_read_feedback(self):
        initiative = self.create_initiative()
        self.login_as(self.other_rep)
        detail = reverse('cep:representative-initiative-detail', args=[initiative.pk])
        self.assertEqual(self.client.get(detail).status_code, 404)
        self.assertEqual(self.client.patch(detail, {'title': 'Changed'}, format='json').status_code, 404)
        self.assertEqual(self.client.delete(detail).status_code, 404)
        self.assertEqual(self.client.get(reverse('cep:representative-initiative-feedback', args=[initiative.pk])).status_code, 404)
        self.assertTrue(Initiative.objects.filter(pk=initiative.pk).exists())

    def test_owner_can_edit_and_delete_with_confirmation_handled_by_ui(self):
        initiative = self.create_initiative()
        self.login_as(self.rep)
        detail = reverse('cep:representative-initiative-detail', args=[initiative.pk])
        self.assertEqual(self.client.patch(detail, {'title': 'Updated'}, format='json').status_code, 200)
        initiative.refresh_from_db()
        self.assertEqual(initiative.title, 'Updated')
        self.assertEqual(self.client.delete(detail).status_code, 204)
        self.assertFalse(Initiative.objects.filter(pk=initiative.pk).exists())

    def test_citizen_feedback_is_visible_to_owner_only(self):
        initiative = self.create_initiative()
        self.login_as(self.citizen)
        url = reverse('cep:citizen-initiative-feedback', args=[initiative.pk])
        self.assertEqual(self.client.post(url, {'text': '   '}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {'text': 'Excellent event'}, format='json').status_code, 201)
        self.assertEqual(InitiativeFeedback.objects.get().citizen, self.citizen)
        self.login_as(self.rep)
        response = self.client.get(reverse('cep:representative-initiative-feedback', args=[initiative.pk]))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]['text'], 'Excellent event')

    def test_admin_and_anonymous_cannot_use_role_specific_endpoints(self):
        self.assertEqual(self.client.get(reverse('cep:citizen-initiatives')).status_code, 401)
        self.login_as(self.admin)
        self.assertEqual(self.client.get(reverse('cep:citizen-initiatives')).status_code, 403)
        self.assertEqual(self.client.get(reverse('cep:representative-initiatives')).status_code, 403)
