/**
 * How-to guide backbones for each app.
 * Hybrid format: pre-written steps + suggested prompts. "Personalize with Ayo"
 * button in WizardShell calls /api/wizard/howto to add a tailored tip.
 */

export const HOW_TO_GUIDES = {
  social: [
    {
      title: 'Pick the right platform for your audience',
      steps: [
        'Look at where your audience already spends time (Instagram for visual brands, TikTok for younger Gen-Z, LinkedIn for B2B).',
        'Start with ONE primary channel before adding more.',
        'Match content format to platform: Reels/Shorts for discovery, carousels for education.',
      ],
      prompts: [
        'Suggest the best 2 platforms for a Lagos-based streetwear brand targeting 18–25 year olds',
        'How often should I post to grow followers on Instagram?',
      ]
    },
    {
      title: 'Writing scroll-stopping hooks',
      steps: [
        'Lead with a number, question, or bold claim in the first 4 words.',
        'Promise a payoff — what will the viewer learn or feel?',
        'Test 3 hook variants per post and double down on the winner.',
      ],
      prompts: [
        'Write 5 hook variants for a product launch announcement',
        'Rewrite this caption to be more punchy: <paste your draft>',
      ]
    },
    {
      title: 'Posting cadence & consistency',
      steps: [
        'Pick a sustainable cadence (3x/week beats 7x/week burnout).',
        'Batch-shoot 2 weeks of content in one day.',
        'Schedule everything with the platform native scheduler or Buffer.',
      ],
      prompts: [
        'Build a 4-week content calendar with 3 posts/week',
      ]
    }
  ],

  brandkit: [
    {
      title: 'Distilling your brand voice',
      steps: [
        'Pick 3 adjectives (e.g. bold, warm, irreverent).',
        'Write 1 sentence of "we sound like…" and 1 of "we never sound like…".',
        'Sanity-check by reading 3 recent posts against the rules.',
      ],
      prompts: [
        'Give me 3 adjective sets for a modern B2B SaaS brand',
      ]
    },
    {
      title: 'Picking colors that convert',
      steps: [
        'Choose ONE hero color + 1 neutral + 1 accent.',
        'Test contrast on dark and light backgrounds.',
        'Reuse across logo, social, web — no exceptions for 90 days.',
      ],
      prompts: [
        'Suggest a 3-color palette for a Pan-African wellness brand',
      ]
    },
  ],

  bizpitch: [
    {
      title: 'The 10-slide pitch deck',
      steps: [
        'Problem · Solution · Market · Product · Traction · Team · Business model · Competition · Ask · Vision.',
        'Each slide answers ONE question in <30 words.',
        'Show real numbers wherever possible.',
      ],
      prompts: [
        'Draft the Problem slide for an Africa-focused payments startup',
      ]
    },
  ],

  crm: [
    {
      title: 'Running the 5-Step Email Reachout Wizard',
      steps: [
        'Step 1 (Audience): Select or import an email-only Target Group (CSV/TSV/JSON — phone columns are stripped automatically).',
        'Step 2 (Theme): Pick Business Persona Onboarding, Products & Services Showcase (via Category & Product dropdowns), or Webinars & Demos.',
        'Step 3 (Compose): Use Visual, HTML, or Split mode, apply Smart Auto-Optimize Copy, and Save Session anytime.',
        'Step 4 & 5 (Launch & Tracking): Preview the live HTML email, dispatch via Resend, and inspect CTR, RSVPs, onboarding, or 1-click Retry.',
      ],
      prompts: [
        'How do I segment warm unconverted clickers into a follow-up Target Group?',
        'Which Intermaven product category should I pitch to SME founders?',
      ]
    },
    {
      title: 'Email (Resend) & WhatsApp (Meta / wa.me) Delivery',
      steps: [
        'Bulk Reachout Wizard campaigns are strictly email-only via Resend with 90-day affiliate attribution cookies.',
        '1-to-1 CRM & Grant follow-ups support Email (Resend) and WhatsApp (Meta Cloud API or 1-click wa.me direct chat).',
        'Every dispatch is logged in the communications audit ledger for full visibility.',
      ],
      prompts: [
        'How do I verify Resend email delivery and retry failed sends?',
      ]
    },
  ],
};

export default HOW_TO_GUIDES;
