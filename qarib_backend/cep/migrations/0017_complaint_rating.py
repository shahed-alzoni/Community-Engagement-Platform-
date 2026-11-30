from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('cep', '0016_complaint_transfer_event')]

    operations = [
        migrations.CreateModel(
            name='ComplaintRating',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stars', models.PositiveSmallIntegerField()),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('complaint', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='rating', to='cep.complaint')),
            ],
            options={'db_table': 'complaint_ratings'},
        ),
        migrations.AddConstraint(
            model_name='complaintrating',
            constraint=models.CheckConstraint(condition=models.Q(stars__gte=1, stars__lte=5), name='complaint_rating_stars_1_5'),
        ),
    ]
