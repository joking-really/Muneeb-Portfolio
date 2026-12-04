/*
 * Site Configuration for Muneeb Ur Rehman ("The Systems Atlas")
 *
 * Update verified links, optional booking/channel URLs, and per-project
 * screenshot or landing-page overrides in this single file without
 * modifying any HTML templates.
 */
(function (global) {
  const SITE_CONFIG = {
    identity: {
      name: "Muneeb Ur Rehman",
      shortName: "Muneeb",
      location: "Lahore, Pakistan",
      region: "Lahore, Punjab, Pakistan",
      availability: "Available globally for remote engineering, consulting and training",
      headline: "Full-Stack AI & Desktop Product Builder · Founder of Axovion.io · Institutional AI Educator",
      tagline: "Production AI systems, native desktop software, and sovereign university infrastructure.",
      photo: "assets/muneeb.webp",
      subheadline:
        "I architect and ship production AI systems, native desktop software (Rust/Tauri), and sovereign institutional infrastructure, from multi-agent business automations at Axovion.io to live university platforms and applied AI training at PTUT and HEC."
    },

    links: {
      /* Verified public URLs */
      axovion: "https://www.axovion.io/",
      astc: "https://astc.ptut.edu.pk",
      projects100: "https://project.ptut.edu.pk",
      sited: "https://sited.ptut.edu.pk",
      pourify: "https://pourify.pk",
      email: "muneebptut@gmail.com",
      workEmail: "ino@axovion.io",
      portfolioUrl: "https://muneebs-portfolio-alpha.vercel.app",
      guidelensLanding: "https://joking-really.github.io/GuideLens/",
      guidelensDemo: "https://youtu.be/x-D5DxyOj_k",
      linkedin: "https://linkedin.com/in/muneeb-rehman-403369255",
      github: "https://github.com/muneeb-8055",
      githubSecondary: "https://github.com/joking-really",

      /* Editable slots: fill in when ready; UI degrades gracefully while empty */
      bookingUrl: "",         /* e.g. "https://cal.com/muneeb/discovery" */
      youtubeUrl: "https://www.youtube.com/@axovionsi",
      youtubeHandle: "@axovionsi",
      formEndpoint: ""        /* Formspree or custom webhook endpoint for intent briefs */
    },

    /* Editable verified metrics (null values are omitted automatically in UI) */
    editableMetrics: {
      studentsOrOfficersTrained: null,
      agencyClientsServed: null
    },

    /*
     * Per-project overrides keyed by project slug.
     * Drop a real production screenshot path into `mockup` (e.g. "assets/mockups/real-astc.webp")
     * or an external dedicated product site into `landingPageUrl` to override defaults cleanly.
     */
    projectOverrides: {
      "astc-portal": { mockup: "", landingPageUrl: "" },
      "ptut-100-projects": { mockup: "", landingPageUrl: "" },
      "sited-2027": { mockup: "", landingPageUrl: "" },
      "guidelens": { mockup: "", landingPageUrl: "https://joking-really.github.io/GuideLens/" },
      "taxflow-ai": { mockup: "", landingPageUrl: "" },
      "axovion-crm": { mockup: "", landingPageUrl: "" },
      "ptut-guard-ai": { mockup: "", landingPageUrl: "" },
      "n8n-automation-suite": { mockup: "", landingPageUrl: "" },
      "ptut-timetable-manager": { mockup: "", landingPageUrl: "" },
      "100-projects-student-portal": { mockup: "", landingPageUrl: "" },
      "super-ai-business-os": { mockup: "", landingPageUrl: "" },
      "school-management-system": { mockup: "", landingPageUrl: "" },
      "pourify": { mockup: "", landingPageUrl: "" },
      "auto-qa": { mockup: "", landingPageUrl: "" },
      "docaudit-studio": { mockup: "", landingPageUrl: "" },
      "multimodal-google-agent": { mockup: "", landingPageUrl: "" },
      "marketintel-report": { mockup: "", landingPageUrl: "" },
      "linkedin-content-generator": { mockup: "", landingPageUrl: "" },
      "exampaperpro": { mockup: "", landingPageUrl: "" },
      "automation-analyzer": { mockup: "", landingPageUrl: "" },
      "ptut-lms-attendance": { mockup: "", landingPageUrl: "" },
      "aica-erp": { mockup: "", landingPageUrl: "" },
      "aquadrop": { mockup: "", landingPageUrl: "" }
    }
  };

  global.SITE_CONFIG = SITE_CONFIG;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = SITE_CONFIG;
  }
})(typeof window !== "undefined" ? window : globalThis);
