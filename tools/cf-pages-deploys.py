import json, urllib.request, re

tok = re.search(r'^[A-Za-z0-9_-]{20,}$', open('/opt/data/.secrets/cloudflare_token').read(), re.M).group(0)
acc = "755d2b2f918cbebe37df7fa8f6ad3f36"

def api(path):
    req = urllib.request.Request('https://api.cloudflare.com/client/v4' + path,
        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req))

deps = api(f'/accounts/{acc}/pages/projects/mobile-american-notary-prod/deployments?per_page=3')['result']
for d in deps[:3]:
    stages = [(s['name'], s['status']) for s in d['stages']]
    print(d.get('short_id'), d.get('environment'), d.get('created_on'), d.get('deployment_status') or d.get('stage_status'), stages)
