FROM minio/minio:latest

EXPOSE 10000
EXPOSE 10001

# Render injects PORT for web services. Use 10000 as a fallback for local runs.
CMD ["sh", "-c", "minio server /data --address :${PORT:-10000} --console-address :10001"]
