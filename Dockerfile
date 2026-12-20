FROM python:3.13-slim

WORKDIR /app

ENV DB_PATH=/data/dual_peak.sqlite3 \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    WEB_CONCURRENCY=1

RUN pip install --no-cache-dir 'gunicorn>=23,<26' \
    && useradd --uid 10001 --create-home roadmap \
    && mkdir -p /data \
    && chown roadmap:roadmap /data

COPY app.py ./
COPY config/ config/
COPY frontend/ frontend/

USER roadmap

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD python -c "import socket; socket.create_connection(('127.0.0.1', 8000), 3).close()"

CMD ["sh", "-c", "python app.py init && exec gunicorn --bind 0.0.0.0:8000 --workers \"$WEB_CONCURRENCY\" --threads 2 --access-logfile - --error-logfile - app:application"]