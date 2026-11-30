from django.urls import reverse
from rest_framework.test import APITestCase

from cep.models import Complaint, ComplaintRating, Organization, OrganizationRepresentativeAssignment, User


class ComplaintRatingTests(APITestCase):
    def setUp(self):
        self.organization = Organization.objects.create(name='Water')
        self.other_organization = Organization.objects.create(name='Electricity')
        self.citizen = User.objects.create_user(full_name='Owner', email='rating-owner@example.com', phone_number='0991122401', password='StrongPass!2026')
        self.other_citizen = User.objects.create_user(full_name='Other', email='rating-other@example.com', phone_number='0991122402', password='StrongPass!2026')
        self.representative = User.objects.create_user(full_name='Water Rep', email='rating-rep@example.com', phone_number='0991122403', password='StrongPass!2026', role=User.Role.ORGANIZATION_REPRESENTATIVE)
        self.other_representative = User.objects.create_user(full_name='Electric Rep', email='rating-other-rep@example.com', phone_number='0991122404', password='StrongPass!2026', role=User.Role.ORGANIZATION_REPRESENTATIVE)
        OrganizationRepresentativeAssignment.objects.create(representative=self.representative, organization=self.organization)
        OrganizationRepresentativeAssignment.objects.create(representative=self.other_representative, organization=self.other_organization)
        self.complaint = Complaint.objects.create(citizen=self.citizen, organization=self.organization, title='Leak', description='Pipe leak', latitude='33.513800', longitude='36.276500')
        self.rating_url = reverse('cep:citizen-complaint-rating', kwargs={'pk': self.complaint.pk})

    def test_only_owner_can_rate_resolved_complaint_once(self):
        self.client.force_authenticate(self.citizen)
        self.assertEqual(self.client.post(self.rating_url, {'stars': 5}, format='json').status_code, 400)
        self.complaint.status = Complaint.Status.RESOLVED
        self.complaint.save(update_fields=['status'])
        for invalid in (0, 6, 'abc'):
            self.assertEqual(self.client.post(self.rating_url, {'stars': invalid}, format='json').status_code, 400)
        self.assertEqual(ComplaintRating.objects.count(), 0)

        self.client.force_authenticate(self.other_citizen)
        self.assertEqual(self.client.post(self.rating_url, {'stars': 4}, format='json').status_code, 404)
        self.client.force_authenticate(self.representative)
        self.assertEqual(self.client.post(self.rating_url, {'stars': 4}, format='json').status_code, 403)

        self.client.force_authenticate(self.citizen)
        response = self.client.post(self.rating_url, {'stars': 4}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['stars'], 4)
        self.assertEqual(self.client.post(self.rating_url, {'stars': 5}, format='json').status_code, 400)
        self.assertEqual(ComplaintRating.objects.get(complaint=self.complaint).stars, 4)
        detail = self.client.get(reverse('cep:citizen-complaint-detail', kwargs={'pk': self.complaint.pk}))
        self.assertEqual(detail.data['rating']['stars'], 4)

    def test_rating_visible_only_to_own_organization_representative(self):
        self.complaint.status = Complaint.Status.RESOLVED
        self.complaint.save(update_fields=['status'])
        self.client.force_authenticate(self.citizen)
        self.assertEqual(self.client.get(reverse('cep:citizen-complaint-detail', kwargs={'pk': self.complaint.pk})).data['rating'], None)
        self.client.post(self.rating_url, {'stars': 3}, format='json')

        representative_url = reverse('cep:representative-complaint-detail', kwargs={'pk': self.complaint.pk})
        self.client.force_authenticate(self.representative)
        self.assertEqual(self.client.get(representative_url).data['rating']['stars'], 3)
        self.client.force_authenticate(self.other_representative)
        self.assertEqual(self.client.get(representative_url).status_code, 404)
