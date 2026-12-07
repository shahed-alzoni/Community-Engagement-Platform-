from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('cep', '0019_initiative_schedule_cover')]

    operations = [
        migrations.AddField(
            model_name='initiativefeedback',
            name='rating',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='initiativefeedback',
            name='rating_slot',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name='initiativefeedback',
            name='text',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.AddConstraint(
            model_name='initiativefeedback',
            constraint=models.CheckConstraint(
                condition=models.Q(rating__gte=1, rating__lte=5) | models.Q(rating__isnull=True),
                name='initiative_feedback_rating_range',
            ),
        ),
        migrations.AddConstraint(
            model_name='initiativefeedback',
            constraint=models.CheckConstraint(
                condition=(models.Q(rating__isnull=True, rating_slot__isnull=True)
                           | models.Q(rating__isnull=False, rating_slot=1)),
                name='initiative_feedback_rating_slot_valid',
            ),
        ),
        migrations.AddConstraint(
            model_name='initiativefeedback',
            constraint=models.UniqueConstraint(
                fields=('initiative', 'citizen', 'rating_slot'),
                name='initiative_one_rating_per_citizen',
            ),
        ),
    ]
