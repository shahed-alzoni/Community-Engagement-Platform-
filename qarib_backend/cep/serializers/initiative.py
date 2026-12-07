from datetime import datetime, time
from pathlib import Path

from django.utils import timezone
from rest_framework import serializers

from cep.models import Initiative, InitiativeFeedback
from cep.serializers.organization_category import IMAGE_SIGNATURES


class InitiativeSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source='organization.citizen_display_name', read_only=True)
    organization_official_name = serializers.CharField(source='organization.name', read_only=True)
    feedback_count = serializers.IntegerField(read_only=True)
    rating_count = serializers.IntegerField(read_only=True)
    average_rating = serializers.FloatField(read_only=True)
    cover_image = serializers.FileField(write_only=True, required=False)
    has_cover_image = serializers.SerializerMethodField()
    cover_image_version = serializers.SerializerMethodField()
    phase = serializers.SerializerMethodField()

    class Meta:
        model = Initiative
        fields = ('id', 'kind', 'title', 'description', 'date', 'time', 'end_date', 'end_time',
                  'cover_image', 'has_cover_image', 'cover_image_version', 'phase', 'location',
                  'latitude', 'longitude', 'organization', 'organization_name', 'organization_official_name',
                  'feedback_count', 'rating_count', 'average_rating', 'created_at', 'updated_at')
        read_only_fields = ('id', 'kind', 'organization', 'organization_name', 'organization_official_name', 'feedback_count', 'rating_count', 'average_rating',
                            'created_at', 'updated_at')

    def get_has_cover_image(self, obj):
        return bool(obj.cover_image)

    def get_cover_image_version(self, obj):
        return obj.updated_at.isoformat() if obj.cover_image else None

    def get_phase(self, obj):
        now = timezone.localtime(timezone.now())
        start = timezone.make_aware(datetime.combine(obj.date, obj.time), timezone.get_current_timezone())
        # Older initiatives have no end time; keep them visible for their start day.
        end = timezone.make_aware(
            datetime.combine(obj.end_date or obj.date, obj.end_time or time.max),
            timezone.get_current_timezone(),
        )
        return 'upcoming' if now < start else 'past' if now > end else 'ongoing'

    def validate_cover_image(self, image):
        signature, content_type = IMAGE_SIGNATURES.get(Path(image.name).suffix.lower(), (None, None))
        header = image.read(12)
        image.seek(0)
        if (not signature or image.size > 5 * 1024 * 1024 or not header.startswith(signature)
                or image.content_type != content_type
                or (content_type == 'image/webp' and header[8:12] != b'WEBP')):
            raise serializers.ValidationError('Choose a valid JPEG, PNG, or WebP image up to 5 MB.')
        return image

    def validate(self, attrs):
        start_date = attrs.get('date', getattr(self.instance, 'date', None))
        start_time = attrs.get('time', getattr(self.instance, 'time', None))
        end_date = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        end_time = attrs.get('end_time', getattr(self.instance, 'end_time', None))
        if self.instance is None and (end_date is None or end_time is None):
            raise serializers.ValidationError({'end_date': 'Choose an end date and time.'})
        if (end_date is None) != (end_time is None):
            raise serializers.ValidationError({'end_time': 'End date and time must be provided together.'})
        if end_date and start_date and start_time and datetime.combine(end_date, end_time) <= datetime.combine(start_date, start_time):
            raise serializers.ValidationError({'end_time': 'End must be after the start.'})
        latitude = attrs.get('latitude', getattr(self.instance, 'latitude', None))
        longitude = attrs.get('longitude', getattr(self.instance, 'longitude', None))
        if (latitude is None) != (longitude is None):
            raise serializers.ValidationError('Latitude and longitude must be provided together.')
        if latitude is not None and not -90 <= latitude <= 90:
            raise serializers.ValidationError({'latitude': 'Enter a valid latitude.'})
        if longitude is not None and not -180 <= longitude <= 180:
            raise serializers.ValidationError({'longitude': 'Enter a valid longitude.'})
        for field in ('title', 'description', 'location'):
            if field in attrs:
                attrs[field] = attrs[field].strip()
                if not attrs[field]:
                    raise serializers.ValidationError({field: 'This field may not be blank.'})
        return attrs


class CitizenInitiativeDetailSerializer(InitiativeSerializer):
    my_rating = serializers.SerializerMethodField()

    class Meta(InitiativeSerializer.Meta):
        fields = InitiativeSerializer.Meta.fields + ('my_rating',)

    def get_my_rating(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        return obj.feedback.filter(citizen=request.user, rating_slot=1).values_list('rating', flat=True).first()


class InitiativeFeedbackSerializer(serializers.ModelSerializer):
    citizen_name = serializers.CharField(source='citizen.full_name', read_only=True)
    rating = serializers.IntegerField(min_value=1, max_value=5, required=True)
    text = serializers.CharField(max_length=2000, allow_blank=True, required=False, default='')

    class Meta:
        model = InitiativeFeedback
        fields = ('id', 'rating', 'text', 'citizen_name', 'created_at')
        read_only_fields = ('id', 'citizen_name', 'created_at')

    def validate_text(self, value):
        return value.strip()
