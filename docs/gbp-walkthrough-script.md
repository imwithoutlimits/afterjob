# AfterJob — GBP access walkthrough (Day-0 onboarding)

- **Video:** `gbp-access-walkthrough.mp4` — 1:44.8, 1920×1080 (16:9), H.264/AAC, burned-in captions + embedded English subtitle track (mov_text)
- **Poster:** `gbp-access-walkthrough-poster.png` — 1920×1080
- **Voice:** Deepgram Aura-2, model `aura-2-thalia-en` (already-connected connector; no new spend beyond that TTS)
- **Design:** AfterJob navy `#0F1B2D`, amber `#F59E0B`, blue `#2563EB`, Inter-like sans (Noto Sans). Mock UI cards are clearly labelled "Illustration — not a Google screenshot" on every frame.
- **Agency Group ID shown/spoken:** 5895086268 (spoken digit by digit)

## Label verification (checked 2027-01-01)

Current Google Business Profile Help ("Manage your Business Profile owners & managers",
https://support.google.com/business/answer/3403100?hl=en-EN): **More ⋮ → Business Profile
settings → People and access → Add (top left) → enter email/ID → Access: Owner or Manager →
Invite.** The video leads with these current labels and honestly names the variants owners
may still see: "Users and access" / "Managers" (for People and access), "Invite new users" /
"+" (for Add), and "Send" (for Invite). Entering an agency/group ID in the invite field and
selecting the matching group is the standard agency-invite flow.

## Script — narration, on-screen text, timestamps

### 0:00.0–0:11.4 — Intro
- **On screen:** AFTERJOB • DAY-0 SETUP / "Give AfterJob access to your Google profile" / "About 2 minutes • You stay the owner / Never share your password" / mock card: You stay the owner; No password needed; About 2 minutes
- **Narration:** "Let's connect AfterJob to your Google Business Profile. It takes about two minutes, you stay the owner, and you never share your password. Follow along on your phone, and pause anytime you need to."

### 0:11.4–0:24.5 — Step 1: Open your profile
- **On screen:** STEP 1 • OPEN YOUR PROFILE / "Open your Business Profile" / "Signed in as the owner" / mock card: search "my business"; business.google.com; Google Search; Google Maps
- **Narration:** "Step one. Open your profile. Go to business.google.com, search Google for my business, or open your business in Google Maps. Make sure you're signed in as the owner."

### 0:24.5–0:39.1 — Step 2: Settings → People and access
- **On screen:** STEP 2 • SETTINGS / "Tap More (three dots), then Business Profile settings" / "Then tap People and access" / mock card: 1 Business Profile settings, 2 People and access; "May also say: 'Users and access' or 'Managers'"
- **Narration:** "Step two. Tap More, the three dots, then Business Profile settings, then People and access. On some accounts, this may say Users and access, or Managers."

### 0:39.1–1:04.1 — Step 3: Add + Agency Group ID
- **On screen:** STEP 3 • ADD AFTERJOB / "Tap Add, then enter our Agency Group ID" / **5895086268** / "Copy it exactly — 10 digits" / mock card: "+ Add" (or "Invite new users"), ID field 5895086268, "AfterJob group — Select it if Google shows it"
- **Narration:** "Step three. Tap Add at the top left. It may say Invite new users, or show a plus sign. Then enter our Agency Group ID: five, eight, nine, nine, nine, zero, five, five, five, six. Wait a moment, and select the matching AfterJob group if Google shows it."

### 1:04.1–1:18.6 — Step 4: Manager + Invite
- **On screen:** STEP 4 • MANAGER + INVITE / "Choose Manager, then tap Invite" / "Manager — not Owner • You keep full control" / mock card: Access — Owner (not this one), Manager (choose this one), Invite button; "Some screens say 'Send'"
- **Narration:** "Step four. Under Access, choose Manager, not Owner. Manager lets us help with your reviews, while you keep full control. Then tap Invite. On some screens, this button says Send."

### 1:18.6–1:26.0 — Step 5: Back in AfterJob
- **On screen:** STEP 5 • BACK IN AFTERJOB / "Tap 'I've added'" / "That tells us to check for your invitation" / mock card: AfterJob "I've added" button
- **Narration:** "Step five. Come back to AfterJob and tap, I've added. That tells us to check for your invitation."

### 1:26.0–1:44.8 — What happens next
- **On screen:** WHAT HAPPENS NEXT / "We verify. You approve every reply." / "Replies are drafted for you / Nothing posts without your approval" / mock card: 5-star new review, Draft reply ready, Approve / Edit
- **Narration:** "What happens next? We verify the access, then AfterJob drafts replies to your reviews for you. Nothing ever posts without your approval. And you can remove our access at any time, in that same People and access screen. That's it. Two minutes, and you're done."

## QA

- ffprobe: duration 104.83s, 1920×1080, 30fps, AAC 48kHz mono narration (loudnorm −16 LUFS), faststart MP4, ~4.0MB.
- Frames extracted at 0:05, 0:50, 1:35 and visually checked: large legible headline/body/caption text, ID unambiguous, no clipped or missing-glyph text, captions fully inside frame.
- No uploads, posts, or spend beyond the already-connected Deepgram TTS.
