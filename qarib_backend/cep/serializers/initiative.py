from rest_framework import serializers

from cep.models import Initiative, InitiativeFeedback


class InitiativeSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source='organization.citizen_display_name', read_only=True)
    feedback_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Initiative
        fields = ('id', 'kind', 'title', 'description', 'date', 'time', 'location',
                  'latitude', 'longitude', 'organization', 'organization_name',
                  'feedback_count', 'created_at', 'updated_at')
        read_only_fields = ('id', 'organization', 'organization_name', 'feedback_count',
                            'created_at', 'updated_at')

    def validate(self, attrs):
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


class InitiativeFeedbackSerializer(serializers.ModelSerializer):
    citizen_name = serializers.CharField(source='citizen.full_name', read_only=True)

    class Meta:
        model = InitiativeFeedback
        fields = ('id', 'text', 'citizen_name', 'created_at')
        read_only_fields = ('id', 'citizen_name', 'created_at')

    def validate_text(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Feedback cannot be empty.')
        if len(value) > 2000:
            raise serializers.ValidationError('Feedback must be 2000 characters or fewer.')
        return value
