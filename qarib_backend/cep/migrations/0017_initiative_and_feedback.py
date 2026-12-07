from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('cep', '0016_complaint_transfer_event'), migrations.swappable_dependency(settings.AUTH_USER_MODEL)]

    operations = [
        migrations.CreateModel(
            name='Initiative',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('kind', models.CharField(choices=[('project', 'Project'), ('event', 'Event')], max_length=12)),
                ('title', models.CharField(max_length=160)),
                ('description', models.TextField()),
                ('date', models.DateField()),
                ('time', models.TimeField()),
                ('location', models.CharField(max_length=255)),
                ('latitude', models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True)),
                ('longitude', models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('organization', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='initiatives', to='cep.organization')),
                ('created_by', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='created_initiatives', to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'initiatives', 'ordering': ['date', 'time', 'id']},
        ),
        migrations.CreateModel(
            name='InitiativeFeedback',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('text', models.TextField()),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('initiative', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='feedback', to='cep.initiative')),
                ('citizen', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='initiative_feedback', to=settings.AUTH_USER_MODEL)),
            ],
            options={'db_table': 'initiative_feedback', 'ordering': ['-created_at', '-id']},
        ),
    ]
