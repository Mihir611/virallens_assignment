#!/usr/bin/env bash
NVIDIA_API_KEY=$(grep '^NVIDIA_API_KEY=' .env | cut -d= -f2- | tr -d '"' | tr -d "'")
[ -z "$NVIDIA_API_KEY" ] && { echo "NVIDIA_API_KEY not found in .env"; exit 1; }

models=$(curl -s https://integrate.api.nvidia.com/v1/models \
  -H "Authorization: Bearer $NVIDIA_API_KEY" \
  | python3 -c "
import sys, json
d = json.load(sys.stdin)
for m in d.get('data', []):
    if 'nemotron' in m['id'].lower() and 'embed' not in m['id'].lower() and 'rerank' not in m['id'].lower():
        print(m['id'])
")

for m in $models; do
  printf "%s -> " "$m"
  curl -s -m 60 -X POST https://integrate.api.nvidia.com/v1/chat/completions \
    -H "Authorization: Bearer $NVIDIA_API_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"model\":\"$m\",\"messages\":[{\"role\":\"user\",\"content\":\"Reply with the single word: ok\"}],\"max_tokens\":200,\"temperature\":0}" \
  | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)
    print('OK:', repr(d['choices'][0]['message']['content'][:60])) if 'choices' in d else print('FAIL:', str(d)[:120])
except Exception as e:
    print('FAIL:', e)
"
done