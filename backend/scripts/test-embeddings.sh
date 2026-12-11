#!/usr/bin/env bash

# Read only the NVIDIA key from .env (sourcing the whole file can break on special characters)
NVIDIA_API_KEY=$(grep '^NVIDIA_API_KEY=' .env | cut -d= -f2- | tr -d '"' | tr -d "'")

if [ -z "$NVIDIA_API_KEY" ]; then
  echo "NVIDIA_API_KEY not found in .env"
  exit 1
fi

for m in \
  nvidia/nv-embedqa-mistral-7b-v2 \
  nvidia/nemotron-3.5-embed-1b \
  nvidia/nemotron-3.5-embed-8b \
  nvidia/embed-qa-4 \
  snowflake/arctic-embed-l \
  nvidia/llama-3.2-nemoretriever-1b-vlm-embed-v1
do
  printf "%s -> " "$m"
  curl -s -X POST https://integrate.api.nvidia.com/v1/embeddings \
    -H "Authorization: Bearer $NVIDIA_API_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"input\":[\"hello\"],\"model\":\"$m\",\"input_type\":\"passage\",\"encoding_format\":\"float\"}" \
  | python3 -c "
import sys, json
d = json.load(sys.stdin)
print('OK, dimension', len(d['data'][0]['embedding'])) if 'data' in d else print('FAIL:', str(d)[:120])
"
done