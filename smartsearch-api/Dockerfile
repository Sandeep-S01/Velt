# syntax=docker/dockerfile:1.7
FROM python:3.12.11-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN groupadd --system velt && useradd --system --gid velt --home /app velt
WORKDIR /app

COPY requirements.txt requirements-base.txt ./
# Install the CPU-only PyTorch wheel before sentence-transformers. Installing
# torch from the default Linux index also resolves multi-gigabyte CUDA runtimes.
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --index-url https://download.pytorch.org/whl/cpu "torch==2.14.0+cpu" && \
    pip install --requirement requirements.txt

COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app

RUN mkdir -p /data/chroma && chown -R velt:velt /app /data/chroma
USER velt

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health/live', timeout=3)"

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1 --proxy-headers --forwarded-allow-ips \"${FORWARDED_ALLOW_IPS:-127.0.0.1}\""]
