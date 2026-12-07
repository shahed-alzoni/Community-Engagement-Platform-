import cep.models.initiative
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('cep', '0018_merge_complaint_rating_initiatives')]

    operations = [
        migrations.AlterField(
            model_name='initiative', name='kind',
            field=models.CharField(choices=[('initiative', 'Initiative'), ('project', 'Project'), ('event', 'Event')], default='initiative', max_length=12),
        ),
        migrations.AddField(
            model_name='initiative', name='end_date',
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='initiative', name='end_time',
            field=models.TimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='initiative', name='cover_image',
            field=models.FileField(blank=True, upload_to=cep.models.initiative.initiative_cover_path),
        ),
    ]
