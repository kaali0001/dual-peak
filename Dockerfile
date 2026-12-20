FROM python:3.13-slim
WORKDIR /app
RUN pip install --no-cache-dir 'gunicorn>=23,<26' && useradd --uid 10001 --create-home roadmap && mkdir /data && chown roadmap:roadmap /data
COPY app.py ./
COPY config/ config/
COPY frontend/ frontend/
ENV DB_PATH=/data/dual_peak.sqlite3 PYTHONUNBUFFERED=1
USER roadmap
EXPOSE 8000
CMD ["sh","-c","python app.py init && exec gunicorn --bind 0.0.0.0:8000 --workers 2 --access-logfile - app:application"]
