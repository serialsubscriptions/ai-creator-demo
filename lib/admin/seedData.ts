// lib/admin/seedData.ts
//
// Declarative seed definition for the admin "Initialize" page.
//
// Shape:
//   - One SeedCategory ("Advertisements") containing:
//     - 4 product prompts (output_type="Product", no parent)
//     - 7 ad-copy prompts (output_type="Advertisement", output_parent_type="Product")
//
// The SeedService reads this constant and creates any missing rows through the
// normal category / advisor-prompt services so that validation rules (trim,
// output_fields_json shape, etc.) stay in one place.

export type SeedPrompt = {
  /** Unique within the category. Used as the idempotency key (category_id + name). */
  name: string;
  /** Body of the advisor prompt — the topics/questions the model must cover. */
  prompt: string;
  /** Produced asset type (e.g. "Product", "Advertisement"). */
  output_type: string;
  /** Required parent asset type, or null for top-level prompts. */
  output_parent_type: string | null;
  /**
   * JSON-encoded object where every value is a string or string[]. This is the
   * exact schema enforced by validateOutputFieldsJson in
   * services/advisor-prompt.service.ts.
   */
  output_fields_json: string;
  /** Display order within the category. */
  sort_id: number;
};

export type SeedCategory = {
  name: string;
  sort_id: number;
  prompts: SeedPrompt[];
};

// ---------------------------------------------------------------------------
// Product prompts (output_type = "Product")
// ---------------------------------------------------------------------------

const PRODUCT_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short, memorable product name (max 60 chars)',
  description: 'One-paragraph plain-English description of the product',
  category: 'Product category or segment (e.g. "consumer electronics")',
  target_audience: 'Primary buyer persona in a single sentence',
  price_range: 'Approximate price point or tier (e.g. "$20-$40", "enterprise")',
  key_differentiators: ['A list of 3-5 short bullet points stating what makes this product unique'],
  proof_points: ['A list of 2-4 concrete evidence items (stats, certifications, awards, quotes)'],
});

const PHYSICAL_PRODUCT_PROMPT: SeedPrompt = {
  name: 'Physical Product',
  sort_id: 0,
  output_type: 'Product',
  output_parent_type: null,
  output_fields_json: PRODUCT_OUTPUT_FIELDS,
  prompt: `Help me define a new physical, consumer-facing product so we can later generate advertising copy for it.

Topics to cover (one question at a time):

1. Product category and form factor
   - What kind of physical product is it? (apparel, gadget, kitchenware, beauty, food & beverage, furniture, toys, etc.)
   - What is the form factor? (single item, multi-pack, subscription box, refill, accessory)

2. Core value proposition
   - What specific problem does it solve for the buyer?
   - What is the "hero" feature or benefit you most want customers to remember?

3. Target buyer
   - Who is the primary customer (age range, life stage, interests, spend level)?
   - What triggers the purchase? (gifting, impulse, replacement, new-need)

4. Differentiators
   - What makes it different or better than the nearest alternative?
   - Any tangible proof (materials, certifications, patents, manufacturing origin, warranty)?

5. Commercial context
   - Price point and where it is sold (DTC site, retail, marketplace, specialty store)?
   - Launch status (new, relaunch, extension of an existing line)?

Stay concise. Capture enough detail that a later ad-copy prompt can write Twitter, Facebook, TV, radio, billboard, AdWords, and display ads without asking the same questions again.`,
};

const INDUSTRIAL_PRODUCT_PROMPT: SeedPrompt = {
  name: 'Industrial Product',
  sort_id: 1,
  output_type: 'Product',
  output_parent_type: null,
  output_fields_json: PRODUCT_OUTPUT_FIELDS,
  prompt: `Help me define a new industrial / B2B physical product so we can later generate trade and channel advertising for it.

Topics to cover (one question at a time):

1. Product definition
   - What is it? (machine, component, consumable, tool, material, instrument)
   - Key technical specifications the buyer cares about (capacity, tolerance, throughput, material grade, duty cycle).

2. Buyer and use case
   - Which industries or plant types use it? (manufacturing, oil & gas, logistics, construction, utilities, food processing, etc.)
   - Who is the economic buyer vs. the technical evaluator vs. the operator?
   - What problem or inefficiency does it replace or improve?

3. ROI and proof
   - Quantifiable benefits: throughput gain, downtime reduction, energy savings, safety or compliance improvement.
   - Certifications, standards, and regulatory approvals (ISO, UL, CE, ATEX, FDA, etc.).
   - Notable reference customers or case-study outcomes if available.

4. Purchasing context
   - Channel (direct sales, distributor, tender, catalog), typical deal size, sales cycle length.
   - Service/support model (install, training, maintenance contracts, warranty terms).

5. Competitive position
   - Nearest alternatives and what this product beats them on.
   - Any risks or objections buyers commonly raise.

Be precise and favor concrete numbers; industrial buyers reward specificity over adjectives.`,
};

const VIRTUAL_PRODUCT_PROMPT: SeedPrompt = {
  name: 'Virtual/Digital Product',
  sort_id: 2,
  output_type: 'Product',
  output_parent_type: null,
  output_fields_json: PRODUCT_OUTPUT_FIELDS,
  prompt: `Help me define a new virtual / digital product (e-book, course, template pack, plug-in, digital asset, game, mobile app one-time purchase, etc.) so we can later generate marketing copy for it.

Topics to cover (one question at a time):

1. What the product is
   - Format (e-book, video course, template library, plug-in, brush pack, preset, mobile/desktop app, virtual goods, digital collectible).
   - Delivery method (instant download, member login, app-store install, cloud access).

2. Outcome promised to the buyer
   - What will they be able to do / make / understand after using it?
   - How long does it take to realize that outcome?

3. Target audience
   - Skill level (beginner, intermediate, pro), profession, or hobby community.
   - What platforms or tools do they already use that this product plugs into?

4. Differentiation and proof
   - What is included in the package (modules, assets, hours of video, number of templates)?
   - Creator credibility, testimonials, past sales, or community size.

5. Commercial setup
   - Price tier, bundles, upgrade paths, refund policy.
   - Where it is sold (own storefront, Gumroad, marketplace, app store).

Stay concise and avoid hype language; ground each answer in something concrete the buyer can verify.`,
};

const SAAS_PRODUCT_PROMPT: SeedPrompt = {
  name: 'SaaS Product',
  sort_id: 3,
  output_type: 'Product',
  output_parent_type: null,
  output_fields_json: PRODUCT_OUTPUT_FIELDS,
  prompt: `Help me define a new SaaS (software-as-a-service) product so we can later generate paid and content advertising for it.

Topics to cover (one question at a time):

1. Category and role
   - Which software category is it in? (CRM, analytics, observability, HR, finance, dev tools, vertical SaaS, etc.)
   - Is it a single-player utility, a team collaboration tool, or an enterprise platform?

2. Jobs-to-be-done
   - What specific job does the primary user hire it to do on a given day?
   - What does their current workflow look like without it, and what does it look like with it?

3. ICP (ideal customer profile)
   - Company size, industry, and geography.
   - Persona and seniority of the buyer vs. the daily user.

4. Differentiation
   - What can this product do that competitors cannot, or what does it do notably faster/cheaper/safer?
   - Any integrations, data moats, compliance certifications (SOC 2, HIPAA, ISO 27001, GDPR).

5. Commercial model
   - Pricing model (seat-based, usage-based, tiers, freemium, free trial).
   - Typical ACV, sales motion (PLG self-serve, inside sales, field sales), sales cycle length.
   - Activation and success metrics you track (time-to-value, weekly active users, net revenue retention).

Keep each answer crisp; ad copy will cite concrete numbers and named customers wherever you can provide them.`,
};

// ---------------------------------------------------------------------------
// Ad copy prompts (output_type = "Advertisement", output_parent_type = "Product")
// ---------------------------------------------------------------------------

const TWITTER_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short internal label for this ad',
  channel: 'Always "X / Twitter"',
  post_text: 'Full post body, 280 chars max, includes the hook and CTA',
  hashtags: ['Up to 3 relevant hashtags without the # prefix'],
  mentions: ['Relevant @-handles to tag, without the @ prefix'],
  media_direction: 'One-sentence description of the image or short-video to pair with the post',
  cta: 'Call to action phrase (e.g. "Shop now", "Start free trial")',
});

const FACEBOOK_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short internal label for this ad',
  channel: 'Always "Facebook"',
  headline: 'Primary headline (max 40 chars)',
  primary_text: 'Main ad body copy (up to 125 chars recommended for above-the-fold)',
  description: 'Link description shown under the headline (max 30 chars)',
  cta_button: 'One of: Shop Now, Learn More, Sign Up, Get Offer, Contact Us, Download, Subscribe',
  media_direction: 'Description of the image, carousel, or video creative',
  audience_targeting: 'One-sentence note on who this should be served to',
});

const TV_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short internal label for the spot',
  channel: 'Always "TV Commercial"',
  runtime_seconds: 'Spot length, typically 15, 30, or 60',
  logline: 'One-sentence concept pitch for the spot',
  voiceover_script: 'Full VO script with timing cues in brackets',
  visual_direction: 'Scene-by-scene visual description (shots, setting, talent, props)',
  on_screen_text: 'Any on-screen text, supers, or legal disclaimers',
  music_and_sfx: 'Music tone and sound-effect notes',
  cta: 'End-frame call to action',
});

const RADIO_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short internal label for the spot',
  channel: 'Always "Radio"',
  runtime_seconds: 'Spot length, typically 15, 30, or 60',
  script: 'Full radio script with speaker cues (VO1, VO2, SFX) and timing',
  music_and_sfx: 'Music bed and sound-effect direction',
  tag: 'Final tagline or URL/phone the listener should remember',
  cta: 'Call to action',
});

const BILLBOARD_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short internal label for the board',
  channel: 'Always "Billboard"',
  headline: 'The single readable-in-3-seconds headline (max 7 words)',
  supporting_line: 'Optional short supporting line (max 6 words)',
  visual_direction: 'Description of the dominant image, color palette, and composition',
  brand_lockup: 'Where the logo sits and any must-include legal or URL',
  cta: 'Short call to action (e.g. a URL, phone, or "Visit today")',
});

const ADWORDS_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short internal label for this ad',
  channel: 'Always "Google Ads (Search)"',
  headlines: ['Up to 15 headline variants, each max 30 chars'],
  descriptions: ['Up to 4 description variants, each max 90 chars'],
  display_path: 'Up to two 15-char path slugs appended to the display URL',
  keywords: ['Recommended keyword cluster to target'],
  cta: 'Primary call to action used across headlines',
});

const DIGITAL_VISUAL_OUTPUT_FIELDS: string = JSON.stringify({
  Name: 'Short internal label for this ad',
  channel: 'Always "Digital Display / Visual Ad"',
  format: 'Banner size or format (e.g. 300x250, 728x90, 1080x1080, 9:16 story)',
  headline: 'Primary on-image headline',
  supporting_text: 'Short supporting copy (1 line, max 10 words)',
  visual_direction: 'Detailed visual description: subject, layout, brand treatment, palette, motion if any',
  cta_button: 'Button label (e.g. "Shop now", "Get demo")',
  landing_page_focus: 'One-sentence note on what the landing page must reinforce',
});

const AD_COPY_PROMPT_PREAMBLE = `You are writing advertising copy for a product that is provided as the parent object. Use the parent product\'s name, description, target audience, differentiators, and proof points to ground every piece of copy; do not invent facts that aren\'t implied by the parent.

When collecting information, only ask for things that are NOT already evident from the parent object, such as:
- campaign objective (awareness, conversion, retargeting)
- offer or promotion to feature (if any)
- tone (playful, premium, technical, urgent)
- any hard constraints (legal disclaimers, approved claims, forbidden words)

Then produce the ad copy per the Output Fields.`;

const TWITTER_AD_PROMPT: SeedPrompt = {
  name: 'X / Twitter Post',
  sort_id: 10,
  output_type: 'Advertisement',
  output_parent_type: 'Product',
  output_fields_json: TWITTER_OUTPUT_FIELDS,
  prompt: `${AD_COPY_PROMPT_PREAMBLE}

Write a single X / Twitter post (<=280 characters including hashtags and link placeholder). Hook in the first 7 words, one clear call to action, and no more than 3 hashtags. Suggest a simple still image or 3-6 second video clip to pair with it.`,
};

const FACEBOOK_AD_PROMPT: SeedPrompt = {
  name: 'Facebook Post',
  sort_id: 11,
  output_type: 'Advertisement',
  output_parent_type: 'Product',
  output_fields_json: FACEBOOK_OUTPUT_FIELDS,
  prompt: `${AD_COPY_PROMPT_PREAMBLE}

Write a single Facebook feed ad: headline (<=40 chars), primary text (<=125 chars recommended to stay above the "See more" fold), link description (<=30 chars), a Meta-approved CTA button label, and media direction (image, carousel, or short video). Keep the opening punchy and benefit-led.`,
};

const TV_AD_PROMPT: SeedPrompt = {
  name: 'TV Commercial Script',
  sort_id: 12,
  output_type: 'Advertisement',
  output_parent_type: 'Product',
  output_fields_json: TV_OUTPUT_FIELDS,
  prompt: `${AD_COPY_PROMPT_PREAMBLE}

Default to a 30-second spot unless the user specifies otherwise. Produce a shootable script with scene-by-scene visual direction, voiceover, on-screen text, music/SFX notes, and a clean end frame with logo and CTA. Time-code the script so total runtime fits the chosen length.`,
};

const RADIO_AD_PROMPT: SeedPrompt = {
  name: 'Radio Ad Copy',
  sort_id: 13,
  output_type: 'Advertisement',
  output_parent_type: 'Product',
  output_fields_json: RADIO_OUTPUT_FIELDS,
  prompt: `${AD_COPY_PROMPT_PREAMBLE}

Default to a 30-second read unless the user specifies otherwise. Produce a radio script in broadcast format (VO1/VO2/SFX cues), include a memorable hook in the first 3 seconds, a clear single benefit, and an end tag with URL or phone number. Assume roughly 2.5 words per second when calibrating length.`,
};

const BILLBOARD_AD_PROMPT: SeedPrompt = {
  name: 'Billboard Description',
  sort_id: 14,
  output_type: 'Advertisement',
  output_parent_type: 'Product',
  output_fields_json: BILLBOARD_OUTPUT_FIELDS,
  prompt: `${AD_COPY_PROMPT_PREAMBLE}

Produce a single outdoor / billboard concept. Hard rules: the headline must be readable in under three seconds at highway speed (<=7 words), the concept must work without audio, and the visual must carry most of the meaning. Include a brand lockup placement note and a short CTA (URL, phone, or action verb).`,
};

const ADWORDS_AD_PROMPT: SeedPrompt = {
  name: 'AdWords (Google Search)',
  sort_id: 15,
  output_type: 'Advertisement',
  output_parent_type: 'Product',
  output_fields_json: ADWORDS_OUTPUT_FIELDS,
  prompt: `${AD_COPY_PROMPT_PREAMBLE}

Produce a Google Responsive Search Ad: up to 15 headline variants (<=30 chars each), up to 4 description variants (<=90 chars each), and two 15-char display-path slugs. Cover different angles (benefit, feature, offer, social proof, objection-handling). Recommend a small keyword cluster of 5-10 intent-matched search terms for the ad group.`,
};

const DIGITAL_VISUAL_AD_PROMPT: SeedPrompt = {
  name: 'Visual Digital Ad',
  sort_id: 16,
  output_type: 'Advertisement',
  output_parent_type: 'Product',
  output_fields_json: DIGITAL_VISUAL_OUTPUT_FIELDS,
  prompt: `${AD_COPY_PROMPT_PREAMBLE}

Design a digital display ad (banner, social static, or short vertical video). Ask which format or size is required (e.g. 300x250, 728x90, 1080x1080, 9:16 story) if not already provided. Deliver a headline, one-line supporting copy, detailed visual direction (subject, layout, brand treatment, palette, motion notes if applicable), a CTA button label, and a one-sentence alignment note for the landing page.`,
};

// ---------------------------------------------------------------------------
// Top-level seed definition
// ---------------------------------------------------------------------------

export const ADVERTISEMENTS_SEED: SeedCategory = {
  name: 'Advertisements',
  sort_id: 0,
  prompts: [
    PHYSICAL_PRODUCT_PROMPT,
    INDUSTRIAL_PRODUCT_PROMPT,
    VIRTUAL_PRODUCT_PROMPT,
    SAAS_PRODUCT_PROMPT,
    TWITTER_AD_PROMPT,
    FACEBOOK_AD_PROMPT,
    TV_AD_PROMPT,
    RADIO_AD_PROMPT,
    BILLBOARD_AD_PROMPT,
    ADWORDS_AD_PROMPT,
    DIGITAL_VISUAL_AD_PROMPT,
  ],
};

export const ALL_SEED_CATEGORIES: SeedCategory[] = [ADVERTISEMENTS_SEED];
