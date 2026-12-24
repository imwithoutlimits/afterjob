/* ============================================================
   AfterJob — Industry catalog (multi-industry expansion)
   ------------------------------------------------------------
   One catalog serves every supported local-business type. Each
   entry carries everything the app needs to tailor itself:
     - vocabulary (what we call the customer / the job / the crew)
     - sample company + location for demo seeds
     - 8–10 seeded reviews for that trade (store.js consumes them)
     - industry-specific issue keywords for the offline draft
       engine (drafts.js merges them with the global ones)
     - positive-reply closing lines in the trade's own voice
     - review-request message templates (request page)
   The onboarding industry picker writes `user.industry`; every
   view reads AJIndustries.get() to render. Adding a vertical =
   adding one object here (plus an optional icon in ui.js).
   ============================================================ */

const AJIndustries = (() => {
  "use strict";

  const GENERIC_ISSUE_WORDS = [
    ["estimate", "estimate"], ["quote", "quote"],
    ["schedule", "scheduling"], ["appointment", "scheduling"],
    ["booking", "scheduling"], ["reservation", "scheduling"],
    ["window", "arrival window"], ["late", "arrival"], ["no-show", "no-show"],
    ["cleanup", "cleanup"], ["mess", "cleanup"], ["mud", "cleanup"],
    ["left behind", "cleanup"], ["tracked", "cleanup"],
  ];

  /* ---------- review helpers (seeds are plain data) ---------- */
  const M = 60 * 1000, H = 60 * M, D = 24 * H;

  /* Each seed: { rating, author, text, ago, reply? } — ago is ms before
     "now" at seed time; reply marks it replied with that reply text. */

  const INDUSTRIES = [

    /* ==================== HOME SERVICES ==================== */

    {
      id: "hvac",
      label: "HVAC company",
      group: "Home services",
      icon: "thermometer",
      blurb: "Heating, cooling & ventilation",
      noun: "customer", jobNoun: "job", crewNoun: "tech",
      sampleCompany: "Ridgeline Heating & Cooling",
      sampleCity: "Boise, ID",
      searchTerms: "hvac heating cooling air conditioning furnace ac ventilation",
      close: [
        "If you ever need us again, you know where to find us.",
        "We'll be ready when the next heat wave or cold snap hits.",
        "Thanks for trusting us with your home comfort.",
      ],
      issueWords: [
        ["air conditioner", "cooling"], ["a/c", "cooling"], [" ac ", "cooling"],
        ["ac quit", "cooling"], ["furnace", "furnace"], ["heater", "heating"],
        ["heating", "heating"], ["water heater", "water heater"],
        ["thermostat", "thermostat"], ["capacitor", "capacitor"],
        ["compressor", "compressor"], ["blower", "blower motor"],
        ["duct", "ductwork"], ["coolant", "cooling"], ["freon", "cooling"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! If we earned it, a quick Google review means the world to us: ${link}`,
        `It was a pleasure taking care of the job. Could you spare 30 seconds to share your experience? ${link}`,
        `We'd love your feedback! Drop us a Google review here: ${link} — it helps neighbors find us.`,
      ],
      voicePlaceholder: "e.g. Friendly and plain-spoken. Always mention same-day service. Never say 'sorry for the inconvenience'.",
      seeds: [
        { rating: 5, author: "Dana R.", ago: 20 * M, reply: "Thank you for the kind words, Dana! Mike will be glad to hear the AC was back up before the school run. We appreciate you trusting us with your home — call us anytime. — The team at Ridgeline Heating & Cooling",
          text: "Mike showed up right when the text said he would. Replaced the blower motor and had the AC running again before my kids got home from school. Fair price, clean work." },
        { rating: 1, author: "Carlos M.", ago: 2 * H,
          text: "Three-hour arrival window blew past five hours. Tech seemed distracted and left the old thermostat in my garage. Bill didn't match the estimate either." },
        { rating: 2, author: "Priya S.", ago: 5 * H,
          text: "AC was 'fixed' on Tuesday and quit again Friday. Took two more days to get someone back out. Disappointed for what we paid." },
        { rating: 5, author: "Jon & Kate W.", ago: 1 * D,
          text: "Burst pipe at 7am and they had someone here by 8:30. Kept us updated the whole time. Lifesavers." },
        { rating: 4, author: "Tom B.", ago: 2 * D,
          text: "Good work on the furnace tune-up. Only complaint is I had to call twice to get an appointment slot that worked for me." },
        { rating: 3, author: "Elaine F.", ago: 3 * D,
          text: "Water heater installed fine, but they tracked mud through the hallway without shoe covers. Little things matter." },
        { rating: 5, author: "Marcus D.", ago: 6 * D, reply: "Marcus, thank you — honest diagnostics are the standard we hold ourselves to. We're grateful for the trust and we'll be here next season. — The team at Ridgeline Heating & Cooling",
          text: "Honest people. Told me my capacitor was fine when another company said I needed a whole new unit. Customer for life." },
        { rating: 1, author: "R. Villanueva", ago: 9 * D,
          text: "Charged $189 diagnostic, then quoted $2,400 to repair a 6-year-old furnace. Second opinion: $180 part. Do your homework before calling these folks." },
        { rating: 4, author: "Hannah K.", ago: 14 * D,
          text: "Solid experience overall. Explained the options without upselling me once. Cleanup could have been a bit better." },
        { rating: 5, author: "Ben O.", ago: 21 * D, reply: "Ben, we're glad the invoice matched to the dollar — that's how it should work every time. Thanks for the trust during a busy week. — The team at Ridgeline Heating & Cooling",
          text: "Fast, polite, and the invoice matched the estimate to the dollar. Thank you for squeezing us in during the heat wave." },
      ],
    },

    {
      id: "plumbing",
      label: "Plumbing company",
      group: "Home services",
      icon: "droplet",
      blurb: "Repair, drains & water heaters",
      noun: "customer", jobNoun: "job", crewNoun: "plumber",
      sampleCompany: "Copperline Plumbing Co.",
      sampleCity: "Austin, TX",
      searchTerms: "plumbing plumber drain water heater pipe leak toilet sewer",
      close: [
        "If anything else ever acts up, we're one call away.",
        "We'll be here when the next plumbing surprise happens.",
        "Thanks for trusting us with your home.",
      ],
      issueWords: [
        ["drain", "drain"], ["clog", "drain"], ["toilet", "toilet"],
        ["water heater", "water heater"], ["leak", "leak"], ["pipe", "piping"],
        ["burst", "piping"], ["sewer", "sewer line"], ["main line", "main line"],
        ["faucet", "faucet"], ["sink", "sink"], ["sump pump", "sump pump"],
        ["water pressure", "water pressure"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! If we earned it, a quick Google review means a lot to a local shop: ${link}`,
        `Glad we could get things flowing again. Could you spare 30 seconds to review your service? ${link}`,
        `We'd love your feedback! Leave us a Google review here: ${link} — it helps your neighbors find a plumber they can trust.`,
      ],
      voicePlaceholder: "e.g. Plain and friendly. We always mention our 2-year workmanship warranty. No corporate speak.",
      seeds: [
        { rating: 5, author: "Melissa T.", ago: 30 * M, reply: "Melissa, thank you! Daniel will be happy to hear the kitchen is back to normal. That's the standard we hold ourselves to. — The team at Copperline Plumbing Co.",
          text: "Daniel found the leak under our sink in ten minutes after another plumber told us we needed a repipe. Fixed same visit, floor dry, no upsell." },
        { rating: 1, author: "Greg S.", ago: 3 * H,
          text: "Main line backed up again a week after the 'clear'. Paid $450 for nothing. No one called to follow up." },
        { rating: 2, author: "Aisha R.", ago: 6 * H,
          text: "Quoted $180 over the phone for a toilet swap, then the final bill was $392 with 'parts fees' nobody mentioned. Not okay." },
        { rating: 5, author: "The Hendersons", ago: 1 * D,
          text: "Water heater died on a Sunday. They answered, and it was replaced by Monday afternoon. Clean install, hauled the old one away." },
        { rating: 4, author: "Chris P.", ago: 2 * D,
          text: "Good work repiping the bathroom. Scheduling took a few calls — the office is busier than the plumbers." },
        { rating: 3, author: "Nina G.", ago: 4 * D,
          text: "Drain works great now, but they left the access panel off and the dang tools were still in my tub when I got home." },
        { rating: 5, author: "Luis C.", ago: 8 * D,
          text: "Hydro-jetted our restaurant's grease line at 6am so we could open. Professional, fast, no drama. This is our plumber now." },
        { rating: 1, author: "Deb W.", ago: 12 * D,
          text: "Tech walked through the house with wet boots, scratched the new floor, and the 'warranty repair' was billed anyway. Still fighting it." },
      ],
    },

    {
      id: "electrical",
      label: "Electrician",
      group: "Home services",
      icon: "zap",
      blurb: "Wiring, panels & EV chargers",
      noun: "customer", jobNoun: "job", crewNoun: "electrician",
      sampleCompany: "BrightPath Electric",
      sampleCity: "Phoenix, AZ",
      searchTerms: "electrician electrical wiring panel outlet ev charger breaker lighting",
      close: [
        "If anything electrical ever worries you, we're a call away.",
        "Stay safe — and call us for anything on your wiring.",
        "Thanks for trusting us with your home's electrical.",
      ],
      issueWords: [
        ["panel", "panel upgrade"], ["breaker", "breaker"], ["outlet", "outlet"],
        ["wiring", "wiring"], ["ev charger", "EV charger"], ["charger", "EV charger"],
        ["flicker", "flickering lights"], ["light", "lighting"], ["fixture", "light fixture"],
        ["ceiling fan", "ceiling fan"], ["generator", "generator"], ["short", "short"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! If we earned it, a Google review helps a local electrician a lot: ${link}`,
        `Glad everything's wired up and working. Mind leaving us a quick review? ${link}`,
        `We'd love your feedback! Google review here: ${link} — it keeps a small shop busy.`,
      ],
      voicePlaceholder: "e.g. Straightforward and safety-first. Mention licensed & insured. Never joke about electricity.",
      seeds: [
        { rating: 5, author: "Priya N.", ago: 45 * M,
          text: "EV charger installed in the garage same week I called. Permits handled, clean conduit run, walked me through everything." },
        { rating: 1, author: "Frank D.", ago: 3 * H,
          text: "Quote for the panel upgrade was $2,100. Invoice says $3,850. 'Found additional work needed' — without a call to approve it." },
        { rating: 2, author: "Jean L.", ago: 7 * H,
          text: "Flickering lights 'fixed' twice. Third time they found the actual bad neutral. Two wasted trips off work for me." },
        { rating: 5, author: "Omar H.", ago: 2 * D,
          text: "Whole-house rewire on a 1962 home, passed inspection first try. Crew covered every floor and labeled the panel beautifully." },
        { rating: 4, author: "Sara K.", ago: 3 * D,
          text: "Recessed lighting looks great. They arrived a bit past the window but called ahead, which I appreciated." },
        { rating: 3, author: "Bill T.", ago: 5 * D,
          text: "Outdoor outlets work fine. Drywall dust from the new boxes got swept but not vacuumed — wife wasn't thrilled." },
        { rating: 5, author: "The Nguyens", ago: 9 * D,
          text: "Lost power before a family party. They found a failed breaker in an hour and saved our weekend. Honest people." },
        { rating: 1, author: "Marcus V.", ago: 13 * D,
          text: "Charged a $150 'diagnostic fee' just to say the GFCI was bad, then wanted $400 more for a $28 part." },
      ],
    },

    {
      id: "roofing",
      label: "Roofing company",
      group: "Home services",
      icon: "home",
      blurb: "Repairs, replacement & storm damage",
      noun: "customer", jobNoun: "job", crewNoun: "crew",
      sampleCompany: "Ironclad Roofing",
      sampleCity: "Denver, CO",
      searchTerms: "roofing roofer roof shingle leak gutter storm damage",
      close: [
        "Here's to many dry years under that roof.",
        "If you ever spot anything up top, call us first.",
        "Thanks for trusting us with your home.",
      ],
      issueWords: [
        ["roof", "roof"], ["shingle", "shingles"], ["leak", "leak"],
        ["gutter", "gutters"], ["hail", "storm damage"], ["storm", "storm damage"],
        ["tile", "tile roof"], ["flat roof", "flat roof"], ["tarp", "emergency tarp"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! A quick Google review helps neighbors find a roofer they can trust: ${link}`,
        `Glad the roof is sorted. Could you spare 30 seconds to share your experience? ${link}`,
        `We'd love your feedback! Review us here: ${link} — it means everything to a local crew.`,
      ],
      voicePlaceholder: "e.g. Plain-spoken and confident. Always mention the 10-year workmanship warranty. Storm-season serious.",
      seeds: [
        { rating: 5, author: "Carol M.", ago: 1 * H,
          text: "Hail claim handled start to finish — they met the adjuster, handled the paperwork, and the new roof is beautiful. Yard was spotless after." },
        { rating: 1, author: "Troy B.", ago: 4 * H,
          text: "Same 'leak fixed' twice in one month. Third visit they finally found the flashing. Took a week off work each time." },
        { rating: 2, author: "Elena S.", ago: 8 * H,
          text: "Crew left nails all over the driveway — two flat tires in the neighborhood. The magnet sweep clearly never happened." },
        { rating: 5, author: "Dave & Ronni F.", ago: 2 * D,
          text: "Full tear-off and replacement in two days. Daily photos in our group chat, on budget, gutters spotless." },
        { rating: 4, author: "Ken W.", ago: 3 * D,
          text: "Solid repair on the valley leak. Scheduling slipped a week because of rain, but they kept me posted." },
        { rating: 3, author: "Yvonne P.", ago: 6 * D,
          text: "Roof looks great, but the quote doubled after 'decking rot' they say they found. No photos until I asked." },
        { rating: 5, author: "Aaron J.", ago: 10 * D,
          text: "Emergency tarp at 11pm during the storm, permanent fix two days later. They treated our flood like their own emergency." },
        { rating: 1, author: "Paula G.", ago: 15 * D,
          text: "Signed a contract in March, pushed to June, then crew no-showed twice. Found another roofer. Avoid." },
      ],
    },

    {
      id: "solar",
      label: "Solar installer",
      group: "Home services",
      icon: "sun",
      blurb: "Panel install & battery backup",
      noun: "customer", jobNoun: "project", crewNoun: "crew",
      sampleCompany: "Suncrest Solar",
      sampleCity: "Tucson, AZ",
      searchTerms: "solar panels installer battery pv photovoltaic energy",
      close: [
        "Here's to sunny days and lower bills.",
        "Watch that production app — and call us with any question.",
        "Thanks for going solar with us.",
      ],
      issueWords: [
        ["solar", "solar array"], ["panel", "panels"], ["inverter", "inverter"],
        ["battery", "battery"], ["monitoring", "monitoring app"], ["permit", "permitting"],
        ["production", "production"], ["meter", "meter"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for going solar with ${company}! A quick Google review helps other homeowners make the switch: ${link}`,
        `Glad your array is live and producing. Mind sharing your experience? ${link}`,
        `We'd love your feedback! Review us here: ${link} — it helps a local crew grow.`,
      ],
      voicePlaceholder: "e.g. Educational, never salesy. Always mention production monitoring and the 25-year warranty.",
      seeds: [
        { rating: 5, author: "Rachel V.", ago: 2 * H,
          text: "System live three weeks early. Crew routed conduit perfectly, and the monitoring app shows exactly the production they promised in the proposal." },
        { rating: 1, author: "Keith D.", ago: 6 * H,
          text: "Production is half of what the sales guy promised. Support keeps saying 'wait for a sunny month'. It's been a sunny month." },
        { rating: 2, author: "Monica F.", ago: 1 * D,
          text: "Install took 4 months from signature — permits, sure. But nobody answered my calls for weeks 2 and 3." },
        { rating: 5, author: "Jim & Ellen R.", ago: 3 * D,
          text: "Battery + panels, and the crew coordinated with our roofer so warranties stayed intact. Bill dropped $180 the first month." },
        { rating: 4, author: "Sam O.", ago: 5 * D,
          text: "Great install. The utility's interconnect took longer than anyone liked, but Suncrest stayed on top of it." },
        { rating: 3, author: "Tessa L.", ago: 7 * D,
          text: "Panels fine, but roof penetrations: one sealant drip on the stucco they had to come back for. Fixed, eventually." },
        { rating: 5, author: "Victor M.", ago: 11 * D,
          text: "They talked me OUT of a bigger system than I needed. Showed the math on my usage. Honest company, rare in this industry." },
        { rating: 1, author: "Dana K.", ago: 16 * D,
          text: "Signed lease-to-own docs, then the 'same equipment' in the contract was substituted with a cheaper inverter brand. Read everything." },
      ],
    },

    {
      id: "landscaping",
      label: "Landscaping & lawn care",
      group: "Home services",
      icon: "leaf",
      blurb: "Mowing, design & irrigation",
      noun: "customer", jobNoun: "service", crewNoun: "crew",
      sampleCompany: "GreenLine Lawn & Landscape",
      sampleCity: "Nashville, TN",
      searchTerms: "landscaping lawn mowing garden irrigation hardscape yard",
      close: [
        "See you on the next service day.",
        "Enjoy the yard — we'll keep it looking sharp.",
        "Thanks for trusting us with your yard.",
      ],
      issueWords: [
        ["lawn", "lawn"], ["mow", "mowing"], ["hedge", "hedges"], ["tree", "trees"],
        ["irrigation", "irrigation"], ["sprinkler", "sprinklers"], ["flowerbed", "flowerbeds"],
        ["mulch", "mulch"], ["weeds", "weeds"], ["yard", "yard"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! A quick Google review keeps our crews rolling: ${link}`,
        `Glad you're happy with the yard. Mind sharing a 30-second review? ${link}`,
        `We'd love your feedback! Google review here: ${link} — neighbors notice good work.`,
      ],
      voicePlaceholder: "e.g. Warm and neighborly. Mention we're a family-run crew. It's okay to sound proud of the work.",
      seeds: [
        { rating: 5, author: "Beth A.", ago: 1 * H,
          text: "First mow of the season and they edged everything, blew off the walk, even trimmed the mailbox posts. My yard has never looked this sharp." },
        { rating: 1, author: "Owen R.", ago: 5 * H,
          text: "Skipped our service twice this month with no notice. When they did come, the crew shredded the flowerbed edge with the trimmer." },
        { rating: 2, author: "Grace L.", ago: 1 * D,
          text: "Irrigation 'repair' lasted 9 days, same zone leaking again. Second visit billed again. Not what I signed up for." },
        { rating: 5, author: "Hector M.", ago: 2 * D,
          text: "They reclaimed a jungle backyard — brush cleared, sod laid, drip lines set. Neighbors keep asking who did it." },
        { rating: 4, author: "Julia N.", ago: 4 * D,
          text: "Hedge trim and mulch look great. Arrived later than the window, but texted an update, which I appreciated." },
        { rating: 3, author: "Pete C.", ago: 6 * D,
          text: "Grass looks good but clippings were left across the pool deck. Small thing, but it's the small things." },
        { rating: 5, author: "The Bergstroms", ago: 9 * D,
          text: "Designed and built our paver patio. On budget, done in the week promised, and the drainage grade was perfect before the storms came." },
        { rating: 1, author: "Marcus E.", ago: 14 * D,
          text: "Ran over the new sod with the mower, blamed the delivery, then quoted me to fix what they broke." },
      ],
    },

    {
      id: "pest",
      label: "Pest control",
      group: "Home services",
      icon: "bug",
      blurb: "Insects, rodents & termite",
      noun: "customer", jobNoun: "treatment", crewNoun: "technician",
      sampleCompany: "Sentinel Pest Solutions",
      sampleCity: "Tampa, FL",
      searchTerms: "pest control exterminator termites ants roaches rodents wasps",
      close: [
        "If anything crawls back, you know the number.",
        "Here's to a pest-free home all season.",
        "Thanks for trusting us with your home.",
      ],
      issueWords: [
        ["ant", "ants"], ["roach", "roaches"], ["termite", "termites"],
        ["wasp", "wasps"], ["spider", "spiders"], ["rodent", "rodents"],
        ["mouse", "rodents"], ["rat", "rodents"], ["flea", "fleas"],
        ["mosquito", "mosquitoes"], ["bed bug", "bed bugs"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! A quick Google review helps neighbors pick a pest pro they can trust: ${link}`,
        `Glad the pests are gone. Could you spare 30 seconds to share how it went? ${link}`,
        `We'd love your feedback! Review us here: ${link} — it means a lot to a local team.`,
      ],
      voicePlaceholder: "e.g. Reassuring and matter-of-fact. Mention pet-safe treatments when relevant. No fear tactics.",
      seeds: [
        { rating: 5, author: "Sandra H.", ago: 2 * H,
          text: "Ant invasion was gone in two days. Tech explained the barrier treatment, noted it was kid-and-pet-safe, and showed me where they were nesting." },
        { rating: 1, author: "Rick P.", ago: 5 * H,
          text: "Roaches came back three weeks after the 'guaranteed' treatment. Callback was scheduled a month out. Guarantee isn't worth the paper." },
        { rating: 2, author: "Lauren B.", ago: 1 * D,
          text: "Tech was in and out in 8 minutes — didn't treat the attic or perimeter like the plan said. What am I paying quarterly for?" },
        { rating: 5, author: "Dan & Marie C.", ago: 2 * D,
          text: "Termite inspection was thorough — crawlspace photos, moisture readings, honest answer that we did NOT need tenting yet. Saved us thousands." },
        { rating: 4, author: "Alissa J.", ago: 4 * D,
          text: "Wasp nests cleared same day we called. Follow-up visit is free if they return, which is why we signed up." },
        { rating: 3, author: "Tom F.", ago: 6 * D,
          text: "Mosquito treatments do work, but the office kept trying to add-on a mole plan I never asked about. Ease off the upsell." },
        { rating: 5, author: "Yuki T.", ago: 9 * D,
          text: "Rodent problem in the attic solved in two visits — sealed entry points, traps, and they even fixed the chewed screen. No smell, done." },
        { rating: 1, author: "Bernice W.", ago: 13 * D,
          text: "Charged $120 emergency fee for a 'same-day' slot that turned into next-day. And the fleas are still hopping." },
      ],
    },

    {
      id: "cleaning",
      label: "Home cleaning service",
      group: "Home services",
      icon: "sparkles",
      blurb: "Recurring & deep cleaning",
      noun: "customer", jobNoun: "cleaning", crewNoun: "team",
      sampleCompany: "SparkHouse Cleaning",
      sampleCity: "Portland, OR",
      searchTerms: "house cleaning maid deep clean move out recurring",
      close: [
        "Enjoy the fresh space — see you next cleaning.",
        "We'll keep it sparkling.",
        "Thanks for trusting us with your home.",
      ],
      issueWords: [
        ["bathroom", "bathroom"], ["kitchen", "kitchen"], ["floor", "floors"],
        ["dust", "dusting"], ["carpet", "carpet"], ["window", "windows"],
        ["deep clean", "deep clean"], ["move-out", "move-out clean"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! A quick Google review means a lot to our small team: ${link}`,
        `Glad you love the clean! Could you spare 30 seconds to review us? ${link}`,
        `We'd love your feedback! Google review here: ${link} — it helps our cleaners get the credit they deserve.`,
      ],
      voicePlaceholder: "e.g. Warm and professional. Mention background-checked, insured teams. No exclamation overload.",
      seeds: [
        { rating: 5, author: "Whitney D.", ago: 1 * H,
          text: "Move-out clean was flawless — oven, blinds, baseboards, the fridge coils. Landlord returned the full deposit and asked for the company's number." },
        { rating: 1, author: "Kurt M.", ago: 4 * H,
          text: "Two cleaners came, stayed 40 minutes, and the bathroom was untouched. Charged full price. Photos requested after the fact proved it." },
        { rating: 2, author: "Ida S.", ago: 1 * D,
          text: "Third cleaning in a row with a different team. Nobody knows my instructions — 'cleaner of the week' is not what recurring means." },
        { rating: 5, author: "Rosa & Tim E.", ago: 2 * D,
          text: "Same team every other Friday for a year now. They key'd in my preferences, noticed things before I do, and are lovely to my dog." },
        { rating: 4, author: "Nate B.", ago: 4 * D,
          text: "Deep clean was thorough. One ceramic got chipped — they reported it themselves and covered it same week. Honest handling." },
        { rating: 3, author: "Fiona G.", ago: 6 * D,
          text: "House smells wonderful and the kitchen shines. But the shower glass had streaks and the top of the fridge was skipped." },
        { rating: 5, author: "Alan P.", ago: 9 * D,
          text: "Booked online at 9pm for the very next day. Texted arrival, left a little card with the team's names. Old-school service, modern process." },
        { rating: 1, author: "Cheryl V.", ago: 12 * D,
          text: "Rescheduled three times in two weeks, then charged a late fee for THEIR cancellation window. Customer service reads from a script." },
      ],
    },

    {
      id: "painting",
      label: "Painting contractor",
      group: "Home services",
      icon: "paint",
      blurb: "Interior & exterior painting",
      noun: "customer", jobNoun: "project", crewNoun: "crew",
      sampleCompany: "TrueTone Painting",
      sampleCity: "Charlotte, NC",
      searchTerms: "painting painter interior exterior repaint drywall",
      close: [
        "Enjoy the fresh look.",
        "If it ever needs a touch-up, we're a call away.",
        "Thanks for trusting us with your home.",
      ],
      issueWords: [
        ["paint", "paint work"], ["color", "color"], ["trim", "trim"],
        ["drip", "drips"], ["line", "cut lines"], ["prime", "priming"],
        ["drywall", "drywall repair"], ["cabinet", "cabinets"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! A quick Google review helps neighbors find a painter who shows up: ${link}`,
        `Glad you love the finish! Mind sharing a 30-second review? ${link}`,
        `We'd love your feedback! Review us here: ${link} — it keeps our crews booked.`,
      ],
      voicePlaceholder: "e.g. Craft-proud but humble. Mention daily cleanup and the 2-year touch-up guarantee.",
      seeds: [
        { rating: 5, author: "Monica R.", ago: 2 * H,
          text: "Cut lines so sharp my mother-in-law asked if we hired a designer. Furniture wrapped, floors covered, everything back in place at the end of each day." },
        { rating: 1, author: "Gil S.", ago: 5 * H,
          text: "Drips on the hardwood, paint on the porch light, and the 'second coat' on the side wall was clearly skipped. Charged full anyway." },
        { rating: 2, author: "Ana L.", ago: 1 * D,
          text: "Color match failed twice on the trim — half the house is two shades off. Took three weeks and two visits to admit it." },
        { rating: 5, author: "Derek & Josh", ago: 2 * D,
          text: "Exterior repaint plus rotten trim replacement. Daily progress photos, spotless yard, done two days early." },
        { rating: 4, author: "Bev T.", ago: 4 * D,
          text: "Great work on the nursery. Only nit: the punch-list touch-up took a week to schedule, though they did come and fix everything." },
        { rating: 3, author: "Carl N.", ago: 6 * D,
          text: "Walls look great. But the quote jumped 15% after 'extra prep'. It looked extra to me too, but say that BEFORE you start." },
        { rating: 5, author: "Sofia M.", ago: 9 * D,
          text: "They spent an hour on color consults at the paint store with me — no charge. Then delivered exactly that color. Zero drama." },
        { rating: 1, author: "Hank O.", ago: 14 * D,
          text: "Crew smoked on the property, radio blasting at 7am, and left a half-used gallon in my garage 'for touch-ups' that isn't even our color." },
      ],
    },

    /* ==================== HEALTH & BEAUTY ==================== */

    {
      id: "dental",
      label: "Dental practice",
      group: "Health & beauty",
      icon: "tooth",
      blurb: "Dentists & orthodontics",
      noun: "patient", jobNoun: "visit", crewNoun: "team",
      sampleCompany: "Brightsmile Family Dental",
      sampleCity: "Madison, WI",
      searchTerms: "dentist dental orthodontist teeth cleaning implants family",
      close: [
        "We'll see you at your next checkup.",
        "Keep smiling — we're here when you need us.",
        "Thanks for trusting us with your smile.",
      ],
      issueWords: [
        ["billing", "billing"], ["insurance", "insurance"], ["copay", "billing"],
        ["hygienist", "hygienist"], ["cleaning", "cleaning"], ["crown", "crown"],
        ["filling", "filling"], ["root canal", "root canal"], ["wait", "wait time"],
        ["pain", "discomfort"], ["numb", "numbness"], ["braces", "braces"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for visiting ${company}! If your visit was a good one, a quick Google review helps other patients find us: ${link}`,
        `We loved seeing you! Could you spare 30 seconds to share your experience? ${link}`,
        `Feedback means the world to a small practice — leave us a review here: ${link}. Thank you!`,
      ],
      voicePlaceholder: "e.g. Warm, clinical but human. Never diagnose in a public reply. Always invite private follow-up.",
      seeds: [
        { rating: 5, author: "Katie S.", ago: 1 * H,
          text: "First visit in 6 years (dental anxiety!) and the hygienist was so gentle and kind. No lecture, just a plan. I actually booked my next cleaning." },
        { rating: 1, author: "Robert L.", ago: 3 * H,
          text: "Bill said my crown was covered; insurance says the code wasn't billed right. Two months of phone tag and now collections. Infuriating." },
        { rating: 2, author: "Michelle P.", ago: 6 * H,
          text: "Waited 55 minutes past my 8am appointment with no apology or update. The cleaning itself was fine, but my whole morning was gone." },
        { rating: 5, author: "The Okafor family", ago: 2 * D,
          text: "They got our 6-year-old excited about brushing. Cartoon ceiling screen, patient hygienist, a 'no-cavities club' badge — my kid asks to go back." },
        { rating: 4, author: "Dan W.", ago: 3 * D,
          text: "Same-day crown saved me a second trip. Tech was excellent. Front desk did fumble my insurance details once, but they sorted it." },
        { rating: 3, author: "Ana R.", ago: 5 * D,
          text: "Dr. Lee is skilled and honest — said I could wait on one molar. But treatment plan pricing wasn't explained until checkout." },
        { rating: 5, author: "Jerome H.", ago: 8 * D,
          text: "Cracked a tooth at 4:45pm; they stayed late, saw me at 5:15, and had a temporary in by 6. Zero pain. Unreal service." },
        { rating: 1, author: "Tina G.", ago: 12 * D,
          text: "Pushed a $2,800 'deep cleaning + nightguard' package the second I sat down. Sought a second opinion: I needed a standard cleaning. Hard pass." },
      ],
    },

    {
      id: "medspa",
      label: "Med spa & aesthetics",
      group: "Health & beauty",
      icon: "flower",
      blurb: "Injectables, laser & skincare",
      noun: "client", jobNoun: "appointment", crewNoun: "provider",
      sampleCompany: "Lumen Aesthetics Med Spa",
      sampleCity: "Scottsdale, AZ",
      searchTerms: "med spa aesthetics botox filler laser facial skincare injector",
      close: [
        "We'll see you at your next appointment.",
        "Here's to glowing skin — see you soon.",
        "Thanks for trusting us with your skin.",
      ],
      issueWords: [
        ["botox", "Botox"], ["filler", "filler"], ["laser", "laser treatment"],
        ["facial", "facial"], ["results", "results"], ["bruise", "bruising"],
        ["swelling", "swelling"], ["price", "pricing"], ["consultation", "consultation"],
      ],
      requestMsgs: (company, link) => [
        `Thank you for visiting ${company}! If you loved your results, a quick Google review helps other clients find us: ${link}`,
        `It was lovely seeing you! Could you spare 30 seconds to share your experience? ${link}`,
        `Your feedback helps our injectors and aestheticians grow — review us here: ${link}. Thank you!`,
      ],
      voicePlaceholder: "e.g. Polished and calm. Never promise specific results publicly. Always suggest a private consult for concerns.",
      seeds: [
        { rating: 5, author: "Chelsea D.", ago: 1 * H,
          text: "Nurse injector mapped my face and talked me out of MORE filler. 'Less is more' — and she was right. Subtle, natural, exactly what I asked for." },
        { rating: 1, author: "Rachel T.", ago: 4 * H,
          text: "Booked and paid for a laser package; after two sessions they told me my skin type needed a different laser. Refund process is a joke so far." },
        { rating: 2, author: "Vanessa K.", ago: 7 * H,
          text: "Consultation was 40 minutes of hard upselling memberships. Felt like a timeshare, not skincare. Didn't book." },
        { rating: 5, author: "Priya M.", ago: 2 * D,
          text: "Tox took perfectly — brows relaxed, not frozen. Aftercare sheet, a follow-up text at day 7, and free touch-up offered at 2 weeks. Five stars." },
        { rating: 4, author: "Lauren B.", ago: 4 * D,
          text: "HydraFacial was lovely and my skin glowed for days. Reception double-booked so I waited 20 min — they comped a boost for it." },
        { rating: 3, author: "Gabby S.", ago: 6 * D,
          text: "Results were fine but pricing wasn't shown until after treatment. 'Units used' math should be up front, period." },
        { rating: 5, author: "Elena V.", ago: 9 * D,
          text: "My wedding-week facial was a miracle — calmed a breakout two days out. She checked in by text on the big day. Above and beyond." },
        { rating: 1, author: "Nora J.", ago: 13 * D,
          text: "Bruised badly after Botox (never told to stop fish oil/supplements) and front desk acted like that's normal and not their problem. Careless." },
      ],
    },

    {
      id: "chiro",
      label: "Chiropractic & physio",
      group: "Health & beauty",
      icon: "activity",
      blurb: "Adjustments & rehab",
      noun: "patient", jobNoun: "visit", crewNoun: "doctor",
      sampleCompany: "AlignWell Chiropractic",
      sampleCity: "Columbus, OH",
      searchTerms: "chiropractor physio physical therapy adjustment spine rehab back pain",
      close: [
        "Keep moving — see you next visit.",
        "We're glad you're back to doing what you love.",
        "Thanks for trusting us with your recovery.",
      ],
      issueWords: [
        ["back", "back pain"], ["neck", "neck pain"], ["adjust", "adjustment"],
        ["x-ray", "X-rays"], ["insurance", "insurance"], ["package", "care package"],
        ["exercise", "exercises"], ["sciatica", "sciatica"], ["shoulder", "shoulder"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for visiting ${company}! If your back (or neck, or everything) feels better, a Google review helps other patients find us: ${link}`,
        `We loved seeing you! Could you spare 30 seconds to share how treatment went? ${link}`,
        `Your progress is why we do this — share your experience here: ${link}. Thank you!`,
      ],
      voicePlaceholder: "e.g. Encouraging and plain-spoken. Celebrate patient progress. Never give medical advice in a reply.",
      seeds: [
        { rating: 5, author: "Steve K.", ago: 2 * H,
          text: "Sciatica had me limping for months. Six visits and a home-exercise plan later I'm back on my bike. He explained every step of the plan." },
        { rating: 1, author: "Allison F.", ago: 5 * H,
          text: "Pushed a $4,500 prepaid 'wellness package' before even examining me. When I declined, the attitude changed completely. We left." },
        { rating: 2, author: "Tom R.", ago: 1 * D,
          text: "$50 copay every visit, forever, was never mentioned up front. The 'care plan' apparently has no end date. Felt baited." },
        { rating: 5, author: "Maggie L.", ago: 2 * D,
          text: "First chiro visit ever — nervous. Dr. Patel did full X-rays, explained exactly what was out of alignment, and gave me the treatment plan in writing." },
        { rating: 4, author: "Corey B.", ago: 4 * D,
          text: "Neck adjustments have helped my desk-neck a lot. Front desk overbooks Friday afternoons though — expect a wait then." },
        { rating: 3, author: "Diane W.", ago: 6 * D,
          text: "The adjustments feel great, but 'we'll need monthly maintenance forever' is a hard sell. I'll finish my plan and reassess." },
        { rating: 5, author: "Coach Reed", ago: 9 * D,
          text: "Sent half my football team here after pre-season. They handle sports rehab properly — measurable goals, not endless visits. Players back on the field faster." },
        { rating: 1, author: "Bruno S.", ago: 13 * D,
          text: "Billed my insurance for services I never received. Discovered it on my EOB. Reported it. Avoid." },
      ],
    },

    {
      id: "salon",
      label: "Salon & barbershop",
      group: "Health & beauty",
      icon: "scissors",
      blurb: "Hair, color & barbering",
      noun: "client", jobNoun: "appointment", crewNoun: "stylist",
      sampleCompany: "The Copper Door Salon",
      sampleCity: "Savannah, GA",
      searchTerms: "salon barbershop hair stylist color balayage barber cuts",
      close: [
        "See you at your next appointment!",
        "Enjoy the fresh look — book again any time.",
        "Thanks for trusting us with your hair.",
      ],
      issueWords: [
        ["color", "color"], ["cut", "cut"], ["balayage", "balayage"],
        ["fade", "fade"], ["highlights", "highlights"], ["wait", "wait time"],
        ["booking", "booking"], ["stylist", "stylist"], ["bleach", "color"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for coming in to ${company}! If you love the result, a quick Google review helps other clients find us: ${link}`,
        `It was great having you in the chair! Mind sharing a 30-second review? ${link}`,
        `Loved having you! Leave your feedback here: ${link} — it makes our stylists' day.`,
      ],
      voicePlaceholder: "e.g. Friendly and a little stylish. It's fine to be warm and personal. Never blame a client publicly.",
      seeds: [
        { rating: 5, author: "Jade M.", ago: 1 * H,
          text: "First balayage in years that didn't go brassy. She matched photos I brought, timed it perfectly, and the blowout survived the humidity." },
        { rating: 1, author: "Chris D.", ago: 4 * H,
          text: "Asked for a 2 on the sides, got a near-skin shave. 'It grows back' is not the response. Won't be back." },
        { rating: 2, author: "Brianna W.", ago: 7 * H,
          text: "Sat 35 minutes past my appointment while my stylist finished a walk-in. The color was decent; the scheduling respect wasn't." },
        { rating: 5, author: "Eddie R.", ago: 2 * D,
          text: "Same barber for three years, same perfect fade every time. Straight-razor finish, hot towel, good conversation. It's a ritual now." },
        { rating: 4, author: "Lauren C.", ago: 4 * D,
          text: "Color correction after a DIY box-dye disaster — they were honest that it would take two sessions, and priced it up front." },
        { rating: 3, author: "Maya T.", ago: 6 * D,
          text: "Hair looks great but the 'treatment upgrade' was added without asking. It's $30, it's the principle." },
        { rating: 5, author: "The Hendersons", ago: 9 * D,
          text: "Kids' cuts for three boys, zero tears, lollipops at the end, and the stylist taught our 7-year-old how to style it himself. Heroes." },
        { rating: 1, author: "Sasha K.", ago: 13 * D,
          text: "Orange. It's orange. I showed a LEVEL 6 COOL BROWN swatch. Now I need a colorist to fix my colorist. Don't risk it." },
      ],
    },

    /* ==================== AUTO & PETS ==================== */

    {
      id: "auto",
      label: "Auto repair & body shop",
      group: "Auto & pets",
      icon: "car",
      blurb: "Repair, service & body work",
      noun: "customer", jobNoun: "job", crewNoun: "mechanic",
      sampleCompany: "Redline Auto Repair",
      sampleCity: "Kansas City, MO",
      searchTerms: "auto repair mechanic brakes transmission oil inspection body shop",
      close: [
        "Drive safe — and we'll see you at your next service.",
        "Here's to many trouble-free miles.",
        "Thanks for trusting us with your vehicle.",
      ],
      issueWords: [
        ["brake", "brakes"], ["engine", "engine"], ["transmission", "transmission"],
        ["diagnostic", "diagnostic"], ["check engine", "check engine light"],
        ["tire", "tires"], ["battery", "battery"], ["oil", "oil change"],
        ["warranty", "warranty"], ["estimate", "estimate"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! If we earned it, a quick Google review helps other drivers find a shop they can trust: ${link}`,
        `Glad you're back on the road. Could you spare 30 seconds to share your experience? ${link}`,
        `We'd love your feedback! Google review here: ${link} — it keeps a local garage honest and busy.`,
      ],
      voicePlaceholder: "e.g. Straight-talking, no jargon. Always mention we show you the old parts. Never talk down to customers.",
      seeds: [
        { rating: 5, author: "Dave M.", ago: 1 * H,
          text: "Told me my brake pads were FINE when another shop quoted me $800. Charged me $0. They've earned my truck's business for life." },
        { rating: 1, author: "Lena P.", ago: 4 * H,
          text: "Check engine light came back two days after the 'fix'. They want another diagnostic fee to look at their own repair. Absurd." },
        { rating: 2, author: "Omar J.", ago: 7 * H,
          text: "Quoted $450 over the phone, invoiced $715 with 'shop supplies' and a disposal fee nobody mentioned. Show me the line items BEFORE." },
        { rating: 5, author: "Sandra Q.", ago: 2 * D,
          text: "Alternator died on a road trip through town. They got me in at 7am, fixed by noon, showed me the old part, and the invoice matched the quote." },
        { rating: 4, author: "Rich T.", ago: 4 * D,
          text: "Solid work on the transmission service. The lobby coffee is bad and the waiting room is 1994, but the wrenching is honest." },
        { rating: 3, author: "Ivy L.", ago: 6 * D,
          text: "Fix was done right, but my car came back with the seat all the way back and the radio on heavy metal. Wiped my odometer sticker too. Small stuff." },
        { rating: 5, author: "Marcus B.", ago: 9 * D,
          text: "Body work after someone T-boned my door. Color match is perfect, handled the rental coordination, and it was done a day early." },
        { rating: 1, author: "Pete A.", ago: 13 * D,
          text: "'Warranty honored' is a joke — battery 'warranty' cost me $45 labor for a part that failed in 8 months. Never again." },
      ],
    },

    {
      id: "vet",
      label: "Veterinary clinic",
      group: "Auto & pets",
      icon: "paw",
      blurb: "Pets & animal care",
      noun: "client", jobNoun: "visit", crewNoun: "vet",
      sampleCompany: "Willow Creek Veterinary Clinic",
      sampleCity: "Asheville, NC",
      searchTerms: "veterinarian vet animal clinic pet dog cat surgery vaccines",
      close: [
        "Give your pet a scratch from us — see you next visit.",
        "We're here for you and your furry family, any time.",
        "Thanks for trusting us with your pet's care.",
      ],
      issueWords: [
        ["wait", "wait time"], ["cost", "cost"], ["estimate", "estimate"],
        ["surgery", "surgery"], ["emergency", "emergency"], ["vaccine", "vaccines"],
        ["sick", "illness"], ["cat", "cat care"], ["dog", "dog care"],
        ["euthanasia", "end-of-life care"], ["groom", "grooming"],
      ],
      requestMsgs: (company, link) => [
        `Thank you for trusting ${company} with your pet's care! A quick Google review helps other pet parents find us: ${link}`,
        `We loved meeting your furry family member! Could you spare 30 seconds to share your visit? ${link}`,
        `Your feedback means the world to our clinic team — review us here: ${link}. Thank you!`,
      ],
      voicePlaceholder: "e.g. Warm and compassionate. Pet owners are family — always acknowledge that. Never give medical advice publicly.",
      seeds: [
        { rating: 5, author: "Anna & Max (the golden)", ago: 2 * H,
          text: "Dr. Chan sat on the floor with our anxious rescue for ten minutes before even touching him. Gentle, thorough, and the follow-up call the next day? Unheard of." },
        { rating: 1, author: "Josh F.", ago: 5 * H,
          text: "$380 'emergency exam' plus $120 X-rays and the vet never even reviewed them with me. Was handed a printout and a bill. Heartless." },
        { rating: 2, author: "Corinne D.", ago: 1 * D,
          text: "Waited an hour past our appointment while my cat screamed in the carrier. Receptionist said 'it's always like this' with a shrug." },
        { rating: 5, author: "The Ramirez family", ago: 2 * D,
          text: "We had to say goodbye to our 14-year-old Lab. They gave us all the time in the world, made a paw print, and sent a card a week later. Still crying, but grateful." },
        { rating: 4, author: "Trevor B.", ago: 4 * D,
          text: "Surgery for our dog's ACL went smoothly and the costs were itemized up front. Rehab check-ins could be more frequent, but the outcome is great." },
        { rating: 3, author: "Holly N.", ago: 6 * D,
          text: "Good care overall, but the estimate doubled from $600 to $1,100 mid-surgery. I get it — things happen — but call BEFORE, always." },
        { rating: 5, author: "Pete & Llama (the cat)", ago: 9 * D,
          text: "They got our feral-turned-housecat vaccinated without a single bite. Cat-whisperers. Also caught a thyroid issue early that our old vet missed for a year." },
        { rating: 1, author: "Sandra M.", ago: 13 * D,
          text: "Front desk lost our vaccine records twice, then blamed US for not having copies. My dog's kennel cough shot is now late because of their paperwork." },
      ],
    },

    /* ==================== FITNESS & FOOD ==================== */

    {
      id: "fitness",
      label: "Gym & fitness studio",
      group: "Fitness & food",
      icon: "dumbbell",
      blurb: "Training, classes & memberships",
      noun: "member", jobNoun: "session", crewNoun: "coach",
      sampleCompany: "Ironwood Strength Studio",
      sampleCity: "Minneapolis, MN",
      searchTerms: "gym fitness studio personal trainer classes crossfit yoga pilates",
      close: [
        "See you at the next session!",
        "Keep showing up — we're proud of you.",
        "Thanks for training with us.",
      ],
      issueWords: [
        ["crowded", "crowds"], ["equipment", "equipment"], ["class", "classes"],
        ["coach", "coaching"], ["cancel", "cancellation policy"], ["membership", "membership"],
        ["billing", "billing"], ["trainer", "training"], ["clean", "cleanliness"],
      ],
      requestMsgs: (company, link) => [
        `Thanks for training with ${company}! If we've helped you get stronger, a quick Google review means a lot: ${link}`,
        `Loved having you in class! Could you spare 30 seconds to share your experience? ${link}`,
        `Your feedback keeps our coaches sharp — review us here: ${link}. Thank you!`,
      ],
      voicePlaceholder: "e.g. Energetic but genuine. Celebrate member wins. Community over sales — never pushy in replies.",
      seeds: [
        { rating: 5, author: "Dana W.", ago: 1 * H,
          text: "Six weeks of small-group training and my deadlift went from 95 to 185. Coaches fix your form without ever making you feel small. This place is special." },
        { rating: 1, author: "Kyle R.", ago: 4 * H,
          text: "Cancelled my membership in March — still being billed in June. 'We never received it' is rich since I have the email confirmation." },
        { rating: 2, author: "Priya K.", ago: 7 * H,
          text: "6am class is so packed there's no floor space. Three people shared one rack. Charge more or open more slots — this is not it." },
        { rating: 5, author: "Big Steve", ago: 2 * D,
          text: "51 years old, never touched a barbell. Nobody laughed, everybody helped. Coach scaled everything to my knees. Down 22 pounds and hooked." },
        { rating: 4, author: "Mia F.", ago: 4 * D,
          text: "Great coaches, real programming. Wish the 5:30pm classes were capped — peak hours are a squeeze — but the training itself is worth it." },
        { rating: 3, author: "Jon P.", ago: 6 * D,
          text: "Facility is solid but two rowers have been 'on order' for three months. Maintenance on the small stuff is slipping." },
        { rating: 5, author: "Aisha T.", ago: 9 * D,
          text: "They pause my membership every winter when I travel — no fee, no fuss, they just do it. Small gym, big heart." },
        { rating: 1, author: "Brett C.", ago: 13 * D,
          text: "New owners doubled the 'annual fee' with 3 weeks' notice and killed open gym hours. Membership terms are not what I signed. Leaving." },
      ],
    },

    {
      id: "restaurant",
      label: "Restaurant & café",
      group: "Fitness & food",
      icon: "utensils",
      blurb: "Restaurants, cafés & catering",
      noun: "guest", jobNoun: "visit", crewNoun: "team",
      sampleCompany: "Hearth & Vine",
      sampleCity: "Santa Fe, NM",
      searchTerms: "restaurant cafe dining catering brunch bar food",
      close: [
        "We can't wait to have you back at the table.",
        "See you soon — the kitchen's already talking about it.",
        "Thanks for dining with us.",
      ],
      issueWords: [
        ["wait", "wait time"], ["server", "service"], ["order", "order"],
        ["food", "food"], ["cold", "food temperature"], ["reservation", "reservation"],
        ["table", "seating"], ["takeout", "takeout order"], ["delivery", "delivery"],
        ["menu", "menu"], ["bill", "bill"],
      ],
      requestMsgs: (company, link) => [
        `Thank you for dining at ${company}! If we earned that fifth star, a quick Google review means everything: ${link}`,
        `We loved having you! Could you spare 30 seconds to share your visit? ${link}`,
        `Enjoyed having you at the table! Leave your feedback here: ${link} — it helps a local kitchen thrive.`,
      ],
      voicePlaceholder: "e.g. Warm and hospitable, like a good host. Thank guests personally. Never argue with a complaint publicly.",
      seeds: [
        { rating: 5, author: "Carol & Jim", ago: 1 * H,
          text: "Anniversary dinner, and they treated us like regulars: comped dessert, the chef sent out a tasting spoon of the special, service was timed perfectly." },
        { rating: 1, author: "Nate G.", ago: 4 * H,
          text: "Waited 50 minutes for cold enchiladas, wrong order anyway, and the server vanished. Manager comped ONE drink. Pass." },
        { rating: 2, author: "Ella R.", ago: 7 * H,
          text: "Booked for a birthday two weeks out; got seated at the worst table next to the kitchen door and the waitstaff forgot the candle AND the cake. Why take reservations?" },
        { rating: 5, author: "Marcus D.", ago: 2 * D,
          text: "The duck ragu here is a crime against other restaurants. Our server steered us exactly right and knew the wine list cold. New date-night spot locked in." },
        { rating: 4, author: "Sofia L.", ago: 4 * D,
          text: "Brunch was delicious and the patio is lovely. Kitchen got slammed and our food took 35 minutes — server kept our coffee topped up and apologized sincerely." },
        { rating: 3, author: "Gordon F.", ago: 6 * D,
          text: "Food is genuinely great. But charging $6 for a side of bread at these prices? Include it. The Nickel-and-Dime Special is not a good look." },
        { rating: 5, author: "The Okada party of 9", ago: 9 * D,
          text: "Handled our messy family reunion like pros — separate checks, kids' meals timed first, and nobody's dish was forgotten. Thank you for a perfect evening." },
        { rating: 1, author: "Danika W.", ago: 13 * D,
          text: "Takeout order was missing two entrees, and the driver-less pickup window meant my food was stone cold when I got home. Called twice, no answer." },
      ],
    },

    /* ==================== EVERYTHING ELSE ==================== */

    {
      id: "other",
      label: "Other local business",
      group: "Everything else",
      icon: "store",
      blurb: "Any single-location local shop",
      noun: "customer", jobNoun: "job", crewNoun: "team",
      sampleCompany: "Your Business",
      sampleCity: "Your town",
      searchTerms: "other local service shop business general custom",
      close: [
        "If you ever need us again, you know where to find us.",
        "We appreciate you supporting a local business.",
        "Thanks for choosing us.",
      ],
      issueWords: [],
      requestMsgs: (company, link) => [
        `Thanks for choosing ${company}! If we earned it, a quick Google review means the world to a local business: ${link}`,
        `It was a pleasure serving you. Could you spare 30 seconds to share your experience? ${link}`,
        `We'd love your feedback! Drop us a Google review here: ${link} — it helps neighbors find us.`,
      ],
      voicePlaceholder: "e.g. Friendly and plain-spoken. Mention what makes your shop different. Keep it human.",
      seeds: [
        { rating: 5, author: "Taylor J.", ago: 1 * H,
          text: "Exactly the kind of service you hope for: quick, honest, fair price, and they actually listened to what I needed. Highly recommend." },
        { rating: 1, author: "Morgan Q.", ago: 4 * H,
          text: "Promised a follow-up call that never came, and the final bill didn't match the quote. Two strikes is all it takes." },
        { rating: 2, author: "Casey B.", ago: 7 * H,
          text: "Work was done, eventually, but communication was radio silence for a week. I shouldn't have to chase updates." },
        { rating: 5, author: "Riley & Sam", ago: 2 * D,
          text: "Went above and beyond — stayed late to finish, explained everything, and the price was exactly what was promised. Customer for life." },
        { rating: 4, author: "Avery K.", ago: 4 * D,
          text: "Great experience overall. Small hiccup with timing but they owned it and made it right. Would use again." },
        { rating: 3, author: "Jordan P.", ago: 6 * D,
          text: "Decent work, decent price. The paperwork and scheduling process could be smoother, but the important stuff was solid." },
        { rating: 5, author: "Robin S.", ago: 9 * D,
          text: "You can tell this team takes pride in their work. Every detail handled, friendly the whole way through. Tell your neighbors." },
        { rating: 1, author: "Drew L.", ago: 13 * D,
          text: "Charged for extras that were never approved and still got the details wrong. Had to redo it myself on the weekend." },
      ],
    },
  ];

  /* ---------- lookup + helpers ---------- */

  const byId = {};
  for (const ind of INDUSTRIES) byId[ind.id] = ind;
  const DEFAULT_ID = "hvac";

  function get(id) {
    return byId[id] || byId[DEFAULT_ID];
  }

  function idOf(user) {
    return (user && user.industry) || DEFAULT_ID;
  }

  function all() { return INDUSTRIES; }

  function groups() {
    const seen = [];
    for (const ind of INDUSTRIES) {
      if (!seen.includes(ind.group)) seen.push(ind.group);
    }
    return seen;
  }

  /* merge generic + industry issue words for the draft engine */
  function issueWords(industryId) {
    const ind = get(industryId);
    return GENERIC_ISSUE_WORDS.concat(ind.issueWords || []);
  }

  /* demo simulate pool: group this industry's seeds by rating */
  function demoPool(industryId) {
    const ind = get(industryId);
    const pool = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const s of ind.seeds || []) {
      const r = Math.max(1, Math.min(5, s.rating | 0));
      pool[r].push({ author: s.author, text: s.text });
    }
    for (const r of [1, 2, 3, 4, 5]) {
      if (!pool[r].length) pool[r].push({ author: "Sample customer", text: "This is sample feedback for a " + ind.label.toLowerCase() + "." });
    }
    return pool;
  }

  /* build the store's seed reviews from an industry. Seeds with a
     hand-written `reply` keep it; the first two 5★ and first 4★
     without one get a realistic pre-written reply so every demo
     inbox shows a mix of replied / needs-reply like a real account. */
  function autoReply(s, ind, company, variant) {
    const f = (s.author || "").split("&")[0].trim().split(/\s+/)[0];
    const name = /^[A-Za-z]+$/.test(f) ? `${f}, ` : "";
    const close = (ind.close || [])[variant % Math.max(1, (ind.close || []).length)] || "Thanks for choosing us.";
    return `${name}thank you for the kind words — we're glad the ${ind.jobNoun} went smoothly.` +
      ` ${close} — The team at ${company}`;
  }

  function seedReviews(industryId, companyName) {
    const ind = get(industryId);
    const company = companyName || ind.sampleCompany;
    let auto5 = 0, auto4 = 0;
    return (ind.seeds || []).map((s, i) => {
      const review = {
        id: "rv-seed-" + String(i + 1).padStart(2, "0"),
        platform: "google",
        rating: s.rating,
        author: s.author,
        text: s.text,
        createdAt: Date.now() - (s.ago || 60 * 1000),
        isRead: false,
        status: "needs-reply",
        replyText: "", repliedAt: null,
        aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      };
      if (s.reply || (s.rating === 5 && auto5 < 2) || (s.rating === 4 && auto4 < 1)) {
        if (s.rating === 5 && !s.reply) auto5++;
        if (s.rating === 4 && !s.reply) auto4++;
        review.isRead = true;
        review.status = "replied";
        review.replyText = s.reply || autoReply(s, ind, company, review.id.charCodeAt(8) || 0);
        review.repliedAt = review.createdAt + 3 * H;
      }
      if (review.rating >= 4) review.isRead = true;
      return review;
    });
  }

  return { all, get, idOf, groups, issueWords, demoPool, seedReviews, DEFAULT_ID, GENERIC_ISSUE_WORDS };
})();
