# MinIO deployment support (Render)

This directory provides Docker-based deployment support for a dedicated MinIO service that can be used as the S3-compatible object storage dependency required by the API runtime.

## Files

- [`Dockerfile`](infra/minio/Dockerfile): Render-compatible MinIO container definition.

## Render service configuration

Create a dedicated Render web service for MinIO with the following settings:

- **Language**: Docker
- **Region**: same region as API/worker/scheduler
- **Dockerfile Path**: `infra/minio/Dockerfile`
- **Docker Build Context Directory**: `.`
- **Disk mount path**: `/data`
- **Health check path**: `/minio/health/live`
- **Docker command override**: _(leave empty; uses Dockerfile CMD)_

### Required MinIO env vars (on the MinIO service)

- `MINIO_ROOT_USER=<strong-random-value>`
- `MINIO_ROOT_PASSWORD=<strong-random-value>`

## Application env wiring

Set the following on API, worker, and scheduler:

- `S3_ENDPOINT=<render-reachable-minio-url>`
- `S3_ACCESS_KEY=<MINIO_ROOT_USER>`
- `S3_SECRET_KEY=<MINIO_ROOT_PASSWORD>`
- `S3_BUCKET=agency-artifacts`
- `S3_REGION=us-east-1`
- `S3_FORCE_PATH_STYLE=true`

These variables are validated by [`appEnvSchema`](packages/config/src/env.ts:14).

## Bucket bootstrap

Create the bucket once after MinIO is live:

- Bucket name: `agency-artifacts`

This ensures runtime health and preflight checks can verify object-storage readiness from [`collectDependencyChecks()`](services/api/src/modules/system-operations/system-operations.service.ts:999).
