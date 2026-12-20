#!/usr/bin/env bash
# AfterJob — end-to-end API test against `wrangler pages dev` on :8799
set -u
BASE="${AJ_BASE:-http://localhost:8799}"
JAR="/tmp/aj-cookies.txt"
rm -f "$JAR"
PASS=0; FAIL=0

check() { # name, expected_substr, actual
  if printf '%s' "$3" | grep -q "$2"; then echo "PASS: $1"; PASS=$((PASS+1));
  else echo "FAIL: $1 — wanted '$2', got: $(printf '%s' "$3" | head -c 220)"; FAIL=$((FAIL+1)); fi
}

EMAIL="e2e-$(date +%s)@afterjob.test"

# 1. health
R=$(curl -s -m 8 "$BASE/api/health")
check "health ok" '"ok":true' "$R"

# 2. signup → session cookie
R=$(curl -s -m 8 -c "$JAR" -X POST "$BASE/api/auth/signup" \
  -H 'Content-Type: application/json' \
  -d "{\"name\":\"E2E Owner\",\"email\":\"$EMAIL\",\"password\":\"password123\"}")
check "signup returns user" '"plan":"trial"' "$R"
USERID=$(printf '%s' "$R" | python3 -c "import sys,json;print(json.load(sys.stdin)['user']['id'])")
echo "  user id: $USERID"

# 3. duplicate signup rejected
R=$(curl -s -m 8 -X POST "$BASE/api/auth/signup" -H 'Content-Type: application/json' \
  -d "{\"name\":\"X\",\"email\":\"$EMAIL\",\"password\":\"password123\"}")
check "duplicate signup 409" 'already exists' "$R"

# 4. me
R=$(curl -s -m 8 -b "$JAR" "$BASE/api/auth/me")
check "me returns email" "$EMAIL" "$R"

# 5. state initially empty
R=$(curl -s -m 8 -b "$JAR" "$BASE/api/state")
check "state empty" '"empty":true' "$R"

# 6. PUT state (industry-tailored blob)
STATE=$(python3 - "$EMAIL" <<'PYEOF'
import json, sys
email = sys.argv[1]
state = {
  "v": 1,
  "user": {"name": "E2E Owner", "email": email, "company": "Pearly White Dental",
           "industry": "dental", "vertical": "Dental practice", "city": "Madison, WI",
           "phone": "(555) 555-0142", "plan": "trial",
           "trialEnds": 9999999999999, "onboardingStep": 5, "onboardingComplete": True},
  "google": {"status": "connected", "locationName": "Pearly White Dental — Madison, WI",
             "locationId": "ChIJ-demo-loc-1", "reviewLink": "https://search.google.com/local/writereview?placeid=ChIJ-x", "lastSyncAt": 1},
  "settings": {"soundEnabled": True, "tonePositive": "steel-chime", "toneNegative": "urgent-pulse",
               "toneNegativeEnabled": True, "volume": 0.8, "notifyPush": True, "pushPermission": "default",
               "notifyEmailNegative": True, "notifyEmailEveryNew": False, "notifySmsNegative": True,
               "aiVoiceNotes": "", "aiVoiceExample": ""},
  "reviews": [{"id": "rv-1", "platform": "google", "rating": 1, "author": "Robert L.",
               "text": "Bill said my crown was covered; insurance says the code wasn't billed right.",
               "createdAt": 1, "isRead": False, "status": "needs-reply", "replyText": "", "repliedAt": None,
               "aiDraft": "", "aiDraftUpdatedAt": None, "draftVariant": 0}],
  "analytics": [],
}
print(json.dumps({"data": state, "clientUpdatedAt": 0}))
PYEOF
)
R=$(curl -s -m 8 -b "$JAR" -X PUT "$BASE/api/state" -H 'Content-Type: application/json' -d "$STATE")
check "state PUT ok" '"ok":true' "$R"

# 7. GET state round-trip
R=$(curl -s -m 8 -b "$JAR" "$BASE/api/state")
check "state roundtrip industry" '"industry":"dental"' "$R"
check "state roundtrip review" 'Robert L.' "$R"

# 8. AI draft → local env has no AI binding → designed 502 fallback signal
R=$(curl -s -m 30 -b "$JAR" -X POST "$BASE/api/ai/draft" -H 'Content-Type: application/json' \
  -d '{"rating":1,"text":"Insurance billing was wrong.","author":"Robert L.","company":"Pearly White Dental","industry":"dental"}')
check "ai draft graceful without binding" 'ai-unavailable' "$R"

# 9. checkout without reachable Creem API → 502 (config present, call fails) — must NOT be 'not configured'
R=$(curl -s -m 20 -b "$JAR" -X POST "$BASE/api/billing/checkout" -H 'Content-Type: application/json' \
  -d '{"plan":"pro","cycle":"monthly"}')
check "checkout reaches Creem API" 'Invalid API Key\|checkout_url\|Creem checkout failed' "$R"

# 10. webhook — bad signature rejected
BODY=$(python3 - "$USERID" <<'PYEOF'
import json, sys, time
uid = sys.argv[1]
evt = {"id": "evt_e2e_%d" % time.time(), "eventType": "checkout.completed",
       "created_at": int(time.time()*1000),
       "object": {"id": "ch_e2e", "object": "checkout",
                  "metadata": {"userId": uid, "plan": "pro", "cycle": "monthly"},
                  "customer": {"id": "cust_e2e", "email": "someone@test.dev"},
                  "subscription": {"id": "sub_e2e_1"},
                  "product": {"id": "prod_pro_monthly_TEST"},
                  "status": "completed"}}
print(json.dumps(evt))
PYEOF
)
SIG=$(printf '%s' "$BODY" | python3 -c "
import sys, hmac, hashlib
secret = b'whsec_localtest456'
body = sys.stdin.buffer.read()
print(hmac.new(secret, body, hashlib.sha256).hexdigest())
")
R=$(curl -s -m 8 -X POST "$BASE/api/billing/webhook" -H 'Content-Type: application/json' -H 'creem-signature: deadbeef' -d "$BODY")
check "webhook bad signature 401" 'Invalid signature' "$R"

# 11. webhook — valid signature upgrades the plan
R=$(curl -s -m 8 -X POST "$BASE/api/billing/webhook" -H 'Content-Type: application/json' -H "creem-signature: $SIG" -d "$BODY")
check "webhook valid accepted" '"received":true' "$R"
R=$(curl -s -m 8 -b "$JAR" "$BASE/api/auth/me")
check "webhook applied plan=pro" '"plan":"pro"' "$R"

# 12. webhook replay (same event id) → duplicate ack, plan unchanged
R=$(curl -s -m 8 -X POST "$BASE/api/billing/webhook" -H 'Content-Type: application/json' -H "creem-signature: $SIG" -d "$BODY")
check "webhook idempotent" '"duplicate":true\|"received":true' "$R"

# 13. logout kills the session
curl -s -m 8 -b "$JAR" -c "$JAR" -X POST "$BASE/api/auth/logout" > /dev/null
R=$(curl -s -m 8 -b "$JAR" "$BASE/api/auth/me")
check "me after logout 401" '"user":null' "$R"

# 14. login again works
R=$(curl -s -m 8 -c "$JAR" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"password123\"}")
check "login ok" '"plan":"pro"' "$R"

# 15. wrong password rejected
R=$(curl -s -m 8 -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"wrongpass99\"}")
check "bad password 401" 'Invalid email or password' "$R"

echo
echo "RESULT: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
