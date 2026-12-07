from datetime import date, datetime, time
import tempfile
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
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
                        'date': '2026-12-10', 'time': '10:30:00', 'end_date': '2026-12-10',
                        'end_time': '12:30:00', 'location': 'Damascus',
                        'latitude': '33.513800', 'longitude': '36.276500'}

    def login_as(self, user):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {AccessToken.for_user(user)}')

    def create_initiative(self, user=None, organization=None):
        return Initiative.objects.create(organization=organization or self.water, created_by=user or self.rep,
                                         kind='event', title='Water workshop', description='Learn water conservation',
                                         date=date(2026, 12, 10), time=time(10, 30), location='Damascus')

    def create_ended_initiative(self):
        initiative = self.create_initiative()
        initiative.date = date(2020, 1, 1)
        initiative.end_date = date(2020, 1, 1)
        initiative.end_time = time(12, 30)
        initiative.save(update_fields=['date', 'end_date', 'end_time'])
        return initiative

    def test_representative_creates_only_for_assigned_organization(self):
        self.login_as(self.rep)
        response = self.client.post(reverse('cep:representative-initiatives'), {**self.payload, 'organization': self.roads.pk}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Initiative.objects.get().organization, self.water)
        self.assertEqual(Initiative.objects.get().created_by, self.rep)
        self.assertEqual(Initiative.objects.get().kind, Initiative.Kind.INITIATIVE)
        self.assertEqual(response.data['organization_name'], 'Water')

    def test_schedule_validation_and_phase_transitions(self):
        self.login_as(self.rep)
        url = reverse('cep:representative-initiatives')
        self.assertEqual(self.client.post(url, {**self.payload, 'end_time': '09:30:00'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {key: value for key, value in self.payload.items() if key != 'end_date'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, self.payload, format='json').status_code, 201)
        detail = reverse('cep:representative-initiative-detail', args=[Initiative.objects.get().pk])
        for moment, expected in [
            (datetime(2026, 12, 10, 10, 29), 'upcoming'),
            (datetime(2026, 12, 10, 11, 0), 'ongoing'),
            (datetime(2026, 12, 10, 12, 31), 'past'),
        ]:
            with patch('cep.serializers.initiative.timezone.now', return_value=timezone.make_aware(moment)):
                self.assertEqual(self.client.get(detail).data['phase'], expected)

    def test_private_cover_upload_and_access(self):
        with tempfile.TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            self.login_as(self.rep)
            photo = SimpleUploadedFile('cover.png', b'\x89PNG\r\n\x1a\n' + b'\x00' * 20, content_type='image/png')
            response = self.client.post(reverse('cep:representative-initiatives'),
                                        {**self.payload, 'cover_image': photo}, format='multipart')
            self.assertEqual(response.status_code, 201, response.data)
            self.assertTrue(response.data['has_cover_image'])
            self.assertNotIn('cover_image', response.data)
            cover_url = reverse('cep:initiative-cover-image', args=[response.data['id']])
            self.assertEqual(self.client.get(cover_url).status_code, 200)
            self.client.credentials()
            self.assertEqual(self.client.get(cover_url).status_code, 401)
            self.login_as(self.other_rep)
            self.assertEqual(self.client.get(cover_url).status_code, 404)
            self.login_as(self.citizen)
            cover_response = self.client.get(cover_url)
            self.assertEqual(cover_response.status_code, 200)
            self.assertEqual(cover_response['Cache-Control'], 'private, no-store')
            self.assertTrue(b''.join(cover_response.streaming_content).startswith(b'\x89PNG'))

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
        initiative = self.create_ended_initiative()
        self.login_as(self.citizen)
        url = reverse('cep:citizen-initiative-feedback', args=[initiative.pk])
        self.assertEqual(self.client.post(url, {'text': 'Excellent event'}, format='json').status_code, 400)
        for invalid_rating in (0, 6, 'not-a-number'):
            self.assertEqual(self.client.post(url, {'rating': invalid_rating}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {'rating': 4, 'text': '  Excellent initiative  '}, format='json').status_code, 201)
        self.assertEqual(InitiativeFeedback.objects.get().citizen, self.citizen)
        self.assertEqual(InitiativeFeedback.objects.get().rating, 4)
        self.assertEqual(InitiativeFeedback.objects.get().text, 'Excellent initiative')
        self.login_as(self.rep)
        response = self.client.get(reverse('cep:representative-initiative-feedback', args=[initiative.pk]))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]['rating'], 4)
        self.assertEqual(response.data[0]['text'], 'Excellent initiative')

    def test_citizen_can_rate_without_comment(self):
        initiative = self.create_ended_initiative()
        self.login_as(self.citizen)
        response = self.client.post(reverse('cep:citizen-initiative-feedback', args=[initiative.pk]), {'rating': 5}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['rating'], 5)
        self.assertEqual(response.data['text'], '')

    def test_rating_requires_confirmed_end_and_is_unique_per_citizen(self):
        initiative = self.create_initiative()
        self.login_as(self.citizen)
        url = reverse('cep:citizen-initiative-feedback', args=[initiative.pk])
        self.assertEqual(self.client.post(url, {'rating': 4}, format='json').status_code, 400)
        initiative.end_date, initiative.end_time = date(2099, 1, 1), time(12, 30)
        initiative.save(update_fields=['end_date', 'end_time'])
        self.assertEqual(self.client.post(url, {'rating': 4}, format='json').status_code, 400)
        initiative.date, initiative.end_date = date(2020, 1, 1), date(2020, 1, 1)
        initiative.save(update_fields=['date', 'end_date'])
        self.assertEqual(self.client.post(url, {'rating': 4}, format='json').status_code, 201)
        self.assertEqual(self.client.post(url, {'rating': 5}, format='json').status_code, 400)
        self.assertEqual(InitiativeFeedback.objects.filter(initiative=initiative, citizen=self.citizen, rating_slot=1).count(), 1)

    def test_rating_aggregates_do_not_publish_comments(self):
        initiative = self.create_ended_initiative()
        self.login_as(self.citizen)
        self.client.post(reverse('cep:citizen-initiative-feedback', args=[initiative.pk]),
                         {'rating': 4, 'text': 'Private comment'}, format='json')
        response = self.client.get(reverse('cep:citizen-initiative-detail', args=[initiative.pk]))
        self.assertEqual(response.data['rating_count'], 1)
        self.assertEqual(response.data['average_rating'], 4.0)
        self.assertEqual(response.data['my_rating'], 4)
        self.assertNotIn('text', response.data)

    def test_admin_and_anonymous_cannot_use_role_specific_endpoints(self):
        self.assertEqual(self.client.get(reverse('cep:citizen-initiatives')).status_code, 401)
        self.login_as(self.admin)
        self.assertEqual(self.client.get(reverse('cep:citizen-initiatives')).status_code, 403)
        self.assertEqual(self.client.get(reverse('cep:representative-initiatives')).status_code, 403)
