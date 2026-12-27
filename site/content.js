/* ------------------------------------------------------------------
   PRATHAM TIWARI, WEBSITE CONTENT

   Everything you may want to change is in this file.
   Open it in Notepad, edit the text between the "quotes", save, and
   refresh the page. No build step is needed.
------------------------------------------------------------------- */
window.SITE = {
  name: "Pratham",
  fullName: "Pratham Tiwari",

  /* ---------- 1. CONTACT ---------- */
  contact: {
    headline: ["Have a story", "to tell?"],
    text: "Let's create something worth watching.",
    // Four ways to reach you. "logo" is whatsapp, discord, instagram or gmail.
    links: [
      { label: "WhatsApp", name: "+91 9769116582", logo: "whatsapp", url: "https://wa.me/919769116582" },
      { label: "Discord", name: "deadpunkk", logo: "discord", url: "https://discord.com/users/374848317475127296" },
      { label: "Instagram", name: "@prathamtiwarii", logo: "instagram", url: "https://www.instagram.com/prathamtiwarii/" },
      { label: "Gmail", name: "prathamtiwari360@gmail.com", logo: "gmail", url: "mailto:prathamtiwari360@gmail.com" },
    ],
  },

  /* ---------- 2. SHOWREEL: to change it, put in a new MP4 ----------
     a) Copy your film to   site/media/showreel/showreel.mp4
     b) Set video to        "media/showreel/showreel.mp4"
     poster is the film's own first frame. The screen flies in with it, then the film plays on from there. */
  showreel: {
    label: "SHOWREEL / 2026",
    video: "media/showreel/showreel.mp4?v=5",
    // A lighter copy for phones. Optional: without it phones play the film above.
    videoPhone: "media/showreel/showreel-phone.mp4?v=5",
    poster: "media/showreel/showreel.webp?v=5",
    // Under the film: the button on phones, and the small hint that there is more below.
    full: "Watch full screen",
    down: "Scroll down",
    emptyMessage: "The 2026 showreel is still in the edit. The work below is ready to watch.",
  },

  /* ---------- INTRO: the words before the site opens ---------- */
  intro: {
    name: "PRATHAM",
    line: "A DIFFERENT WAY TO SEE.",
    click: "CLICK ONCE TO ENTER",
    tap: "TAP ONCE TO ENTER",
    skip: "Skip intro",
  },

  /* ---------- 3. HERO ---------- */
  hero: {
    role: "Video Editor & Visual Storyteller",
    intro: "I turn raw footage into stories that move people.",
    cta: "Explore my work",
    // The project behind each letter of PRATHAM, in order.
    shots: [
      "Archit x INSO",
      "Watch Society",
      "eBay to Amazon",
      "Twenty Rupees",
      "Ketchup & Mustard",
      "Arak Property",
      "Nike Mind 001",
    ],
  },

  /* ---------- 4. SELECTED WORK ----------
     videoBase is the folder that holds the web copies of your films. The large
     originals stay in Pratham Portfolio and are never sent online.
     show: false hides a project without deleting it.
     size: "full", "large", "half", "small" or "quarter" sets its place in the grid.
     focus (optional) is the point kept in view when the still is cropped square. */
  videoBase: "media/films/",
  // Lighter copies for phones, made by "npm run phone". Without one a phone plays the film above.
  phoneBase: "media/films/phone/",
  work: {
    title: "Selected work",
    text: "Podcasts, reels, ads and one very loud night.",
    // One line for people with a mouse, one for people on a phone.
    hint: "Slide across a frame to skim it, click to watch it with sound.",
    hintTouch: "Tap a frame to watch it with sound.",
    // Under an open film in the 3D room.
    back: "Back to archive",
  },
  projects: [
    {
      slug: "ebay-to-amazon",
      title: "eBay to Amazon",
      category: "Motion graphics",
      description: "A reseller's year in one minute, told with cut-outs, 3D boxes and numbers that land on the word.",
      file: "Longforms/Podcast 2.mp4",
      duration: "1:02",
      format: "wide",
      size: "full",
      show: true,
      focus: "52% 50%",
    },
    {
      slug: "nike-mind",
      title: "Nike Mind 001",
      category: "Social reel",
      description: "Fourteen seconds, one shoe and a new visual idea on almost every word.",
      file: "Shorts/Nike Edit.mp4",
      duration: "0:14",
      format: "tall",
      size: "small",
      show: true,
      focus: "50% 38%",
    },
    {
      slug: "ketchup-and-mustard",
      title: "Ketchup & Mustard",
      category: "Podcast",
      description: "A table conversation about showing up for people. 3D enters only when the story asks for it.",
      file: "Longforms/Clean Podcast.mp4",
      duration: "1:54",
      format: "wide",
      size: "large",
      show: true,
    },
    {
      slug: "watch-society",
      title: "Watch Society",
      category: "Commercial",
      description: "Gloved hands, gold metal and a quiet close on the name.",
      file: "Shorts/Watch society.mp4",
      duration: "0:29",
      format: "tall",
      size: "small",
      show: true,
      focus: "50% 46%",
    },
    {
      slug: "twenty-rupees",
      title: "Twenty Rupees",
      category: "Hindi podcast",
      description: "From counting coins at home to a first salary, in warm light and very few words.",
      file: "Longforms/Hindi Podcast.mp4",
      duration: "0:45",
      format: "wide",
      size: "half",
      show: true,
    },
    {
      slug: "foil-triggers",
      title: "Foil Triggers",
      category: "Hindi podcast",
      description: "A swollen battery, a hidden keyboard and two triggers made of kitchen foil.",
      file: "Longforms/Hindi Podcast 2.mp4",
      duration: "0:44",
      format: "wide",
      size: "half",
      show: true,
    },
    {
      slug: "quality",
      title: "Quality Over Quantity",
      category: "Social reel",
      description: "Two creators on posting less and meaning it.",
      file: "Shorts/Podcast Shortform.mp4",
      duration: "0:36",
      format: "tall",
      size: "small",
      show: true,
    },
    {
      slug: "arak-property",
      title: "Arak Property",
      category: "Commercial",
      description: "A renovation walked room by room, with every cost on screen.",
      file: "Shorts/Arak Property Ad.mp4",
      duration: "1:05",
      format: "tall",
      size: "small",
      show: true,
    },
    {
      slug: "pehla-stage",
      title: "Pehla Stage",
      category: "Hindi podcast",
      description: "The trip to a first stage, told as one calm vertical story.",
      file: "Shorts/Hindi Podcast.mp4",
      duration: "1:26",
      format: "tall",
      size: "small",
      show: true,
    },
    {
      slug: "archit-x-inso",
      title: "Archit x INSO",
      category: "Event film",
      description: "Sixty seconds inside a club night that opens with a teddy bear falling out of the sky.",
      file: "Shorts/Archit x INSO.mp4",
      duration: "1:00",
      format: "wide",
      size: "large",
      show: true,
      focus: "62% 50%",
    },

    /* Hidden: these films are no longer in the Pratham Portfolio folder.
       To bring one back, put its film back in the folder and set show to true. */
    {
      slug: "grind",
      title: "Grind",
      category: "Podcast",
      description: "An answer about not giving up, carried by one iron ball that has to get up the hill.",
      file: "Longforms/Fast Podcast.mp4",
      duration: "0:39",
      format: "wide",
      size: "full",
      show: false,
      focus: "28% 50%",
    },
    {
      slug: "saul-paul",
      title: "Saul Paul",
      category: "Talking head",
      description: "Six ways to find your strengths, straight to camera.",
      file: "Shorts/Saul Paul.mp4",
      duration: "0:31",
      format: "tall",
      size: "quarter",
      show: false,
    },
    {
      slug: "jason-watson",
      title: "Jason Watson",
      category: "Social reel",
      description: "A coaching talk graded like a film still.",
      file: "Shorts/Jason Watson.mp4",
      duration: "0:36",
      format: "tall",
      size: "quarter",
      show: false,
      focus: "50% 45%",
    },
    {
      slug: "kim-gross",
      title: "Kim Gross",
      category: "Long form",
      description: "A long-form talk on letting go of perfectionism.",
      file: "Longforms/Kim Gross.mp4",
      duration: "8:41",
      format: "wide",
      size: "half",
      show: false,
    },
  ],

  /* ---------- 5. WHAT I DO: project is the slug of the clip that proves it ---------- */
  services: {
    title: "What I do",
    items: [
      { name: "Podcast editing", text: "Long conversations cut down to the part worth replaying, with captions you can read at a glance.", project: "ketchup-and-mustard" },
      { name: "Social media content", text: "Vertical reels with a strong first second and no dead air after it.", project: "nike-mind" },
      { name: "Motion graphics", text: "Type, cut-outs and 3D scenes that explain the line being spoken.", project: "foil-triggers" },
      { name: "Commercial editing", text: "Product and property films where the thing for sale stays the hero.", project: "watch-society" },
      { name: "Visual storytelling", text: "Event footage shaped into an opening, a build and an ending.", project: "archit-x-inso" },
      { name: "Color grading", text: "One consistent look that holds from the first shot to the last.", project: "twenty-rupees" },
    ],
  },

  /* ---------- OPEN THE EDIT: one real project, taken apart ----------
     The layers come from the eBay to Amazon project file (site/media/edit). */
  edit: {
    title: "Open the edit",
    text: "Twelve seconds of eBay to Amazon, pulled apart into its real layers. Switch any of them off to see what it was doing.",
    project: "ebay-to-amazon",
    layers: ["Footage", "Backdrop", "Type behind", "Cut-out", "3D scenes", "Captions"],
    sounds: ["Voice", "Music", "Effects"],
    listen: "Play with sound",
    mute: "Sound off",
    together: "Put it together",
    apart: "Pull it apart",
    watch: "Watch the whole film",
  },

  /* ---------- 6. MY APPROACH ---------- */
  approach: {
    title: "My approach",
    // The film that stands for how you work. "project" is the slug of a film above.
    feature: {
      project: "quality",
      title: "Quality over quantity",
      text: "Every second has to earn its place. I would rather cut a good shot than keep one the story does not need.",
      watch: "Watch the film",
    },
    steps: [
      { name: "Understand the story", text: "I watch everything first and find the one line the edit has to serve." },
      { name: "Shape the narrative", text: "I cut for meaning before style. If a moment does not move the story, it goes." },
      { name: "Build the visual rhythm", text: "Pace, type, motion and sound come in together, timed to the voice." },
      { name: "Refine every frame", text: "Color, captions, spacing and sound get checked shot by shot." },
      { name: "Deliver the final experience", text: "You get finished films, sized for the screens they will play on." },
    ],
  },

  /* ---------- 7. ABOUT ---------- */
  about: {
    title: "About",
    statement:
      "I'm Pratham Tiwari, a video editor. I look for the line that matters, then build the picture, the type and the sound around it until the edit disappears and only the story is left.",
    facts: [
      { label: "Experience", value: "2+ years" },
      { label: "Edits in", value: "English and Hindi" },
      { label: "Formats", value: "Podcasts, reels, commercials, event films" },
    ],
    // Optional: add a photo to site/media and write its path here, e.g. "media/portrait.jpg"
    portrait: "",
  },
};
