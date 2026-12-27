/**
 * The ready-made prompts of a `.prompter` board's preset nodes: identity
 * (how closely to match a reference image), character position and
 * expression, hands, lighting and color, camera settings, styles, and aspect ratio. A node keeps only which options are picked; the
 * wording lives here, so it is the same on every board and reaches the
 * prompt only.
 *
 * Preset nodes linked straight to each other make one prompt together
 * ({@link presetPrompt}): two style nodes blend into one style instead of
 * naming two.
 */

/** The sets of options a preset node can offer. */
export type PresetKind =
  | "identity"
  | "position"
  | "expression"
  | "hands"
  | "lighting"
  | "camera"
  | "style"
  | "aspect";

export type PresetOption = {
  /** Saved in the file: never change one. */
  id: string;
  /** As the dropdown lists it. */
  name: string;
  /** What it means, under its name in the dropdown (one-choice sets). */
  hint?: string;
  /** Width over height: drawn as a small frame in the dropdown. */
  ratio?: number;
  /** What it adds to the prompt. Missing for styles: the name says it all. */
  text?: string;
  /** `text` stands without its name in front. */
  bare?: boolean;
};

export type PresetSet = {
  /** The node's title. */
  title: string;
  /** Its short name inside a sentence of the prompt. */
  topic: string;
  /** The dropdown while nothing is picked. */
  placeholder: string;
  /** Leads the prompt when several options are picked. */
  lead?: string;
  /** In front of an option's text in the prompt, instead of its name. */
  label?: string;
  /**
   * Only one option at a time, and which one counts where linked nodes
   * disagree: the `strongest` (the options run from strongest to weakest),
   * or the `last` one in the chain.
   */
  single?: "strongest" | "last";
  /**
   * One option of each group: picking another replaces it, and of linked
   * nodes the last one counts. The picks make one paragraph after `label`.
   */
  onePerGroup?: boolean;
  /**
   * Ends that paragraph whatever is picked, also when nothing is
   * (`onePerGroup` sets).
   */
  always?: string;
  /** Picked in a new node. */
  initial?: string;
  /** Something to know about the node, shown on it. */
  note?: string;
  groups: { heading?: string; options: PresetOption[] }[];
};

const IDENTITY: PresetSet = {
  title: "Identity",
  topic: "identity",
  placeholder: "Pick how closely to match",
  label: "Identity",
  single: "strongest",
  initial: "exact",
  note: "Attach your reference image when you use this prompt.",
  groups: [
    {
      heading: "Match the reference image",
      options: [
        {
          id: "exact",
          name: "Exact match",
          hint: "Same face, hair, body and outfit",
          text: "Follow the attached reference image strictly. The subject must be the same one: keep the exact face shape, facial features, proportions, skin tone, hair, build and distinguishing marks, and the same clothing and accessories unless this prompt asks for others. Do not beautify, age or alter the subject. Pose, expression, style, lighting and camera may change how the subject is shown, never who it is. Where anything conflicts with the subject's identity, the reference image wins.",
        },
        {
          id: "close",
          name: "Close match",
          hint: "Clearly the same subject, small changes allowed",
          text: "Use the attached reference image as the main guide for the subject. Keep it clearly recognizable, with the same overall face, hair and build. Expression, pose, clothing and small details may change where the scene calls for it.",
        },
        {
          id: "loose",
          name: "Loose match",
          hint: "Only the general look, free to reinterpret",
          text: "Use the attached reference image as loose inspiration for the subject. Carry over only the general look, such as hair color, build and overall mood, and reinterpret everything else freely. The subject does not have to be recognizable as the one in the image.",
        },
      ],
    },
  ],
};

const POSITION: PresetSet = {
  title: "Character Position",
  topic: "character position",
  placeholder: "Pick a pose, direction and place",
  label: "Character position",
  onePerGroup: true,
  groups: [
    {
      heading: "Pose",
      options: [
        {
          id: "standing",
          name: "Standing",
          text: "The character stands upright in a natural, relaxed stance.",
        },
        {
          id: "power-stance",
          name: "Power stance",
          text: "The character stands tall with feet apart, shoulders back and chest open.",
        },
        {
          id: "arms-crossed",
          name: "Arms crossed",
          text: "The character stands with arms crossed over the chest.",
        },
        {
          id: "leaning",
          name: "Leaning",
          text: "The character leans casually against a wall or object, weight on one leg.",
        },
        {
          id: "sitting",
          name: "Sitting",
          text: "The character sits in a natural posture, with the weight resting on the seat.",
        },
        {
          id: "cross-legged",
          name: "Sitting cross-legged",
          text: "The character sits cross-legged on the ground.",
        },
        {
          id: "kneeling",
          name: "Kneeling",
          text: "The character kneels on one knee.",
        },
        {
          id: "crouching",
          name: "Crouching",
          text: "The character crouches low, knees bent and balanced.",
        },
        {
          id: "lying",
          name: "Lying down",
          text: "The character lies down, body relaxed against the surface.",
        },
        {
          id: "walking",
          name: "Walking",
          text: "The character is caught mid-step while walking, arms swinging naturally.",
        },
        {
          id: "running",
          name: "Running",
          text: "The character runs at full stride, body leaning forward.",
        },
        {
          id: "jumping",
          name: "Jumping",
          text: "The character is in mid-air during a jump, both feet off the ground.",
        },
        {
          id: "fighting",
          name: "Fighting stance",
          text: "The character holds a balanced fighting stance, knees bent and guard up.",
        },
      ],
    },
    {
      heading: "Facing",
      options: [
        {
          id: "front",
          name: "Front view",
          text: "The body faces the camera directly.",
        },
        {
          id: "three-quarter",
          name: "Three-quarter view",
          text: "The body is turned about 45 degrees from the camera, in a three-quarter view.",
        },
        {
          id: "profile",
          name: "Side profile",
          text: "The body is turned 90 degrees from the camera, in full side profile.",
        },
        {
          id: "over-shoulder",
          name: "Looking over the shoulder",
          text: "The back is turned to the camera and the head looks back over one shoulder.",
        },
        {
          id: "back",
          name: "Back view",
          text: "The character faces away from the camera, seen from behind.",
        },
      ],
    },
    {
      heading: "Place in the frame",
      options: [
        {
          id: "center",
          name: "Center",
          text: "Place the character in the center of the frame.",
        },
        {
          id: "left",
          name: "Left third",
          text: "Place the character on the left third of the frame, with open space on the right.",
        },
        {
          id: "right",
          name: "Right third",
          text: "Place the character on the right third of the frame, with open space on the left.",
        },
        {
          id: "foreground",
          name: "Foreground",
          text: "Place the character large in the foreground, close to the camera.",
        },
        {
          id: "background",
          name: "Background",
          text: "Place the character small in the background, with the surroundings dominating the frame.",
        },
      ],
    },
  ],
};

const EXPRESSION: PresetSet = {
  title: "Character Expression",
  topic: "character expression",
  placeholder: "Pick an expression",
  label: "Character expression",
  onePerGroup: true,
  groups: [
    {
      heading: "Expression",
      options: [
        {
          id: "neutral",
          name: "Neutral",
          text: "A neutral face, with relaxed brows and mouth.",
        },
        {
          id: "soft-smile",
          name: "Soft smile",
          text: "A soft closed-mouth smile with warm, gentle eyes.",
        },
        {
          id: "happy",
          name: "Happy",
          text: "A bright open smile, with raised cheeks and light creases around the eyes.",
        },
        {
          id: "laughing",
          name: "Laughing",
          text: "Genuine laughter, with an open mouth, lifted cheeks and narrowed eyes.",
        },
        {
          id: "confident",
          name: "Confident",
          text: "A confident look, with a steady gaze, lifted chin and slight smirk.",
        },
        {
          id: "determined",
          name: "Determined",
          text: "A determined look, with a set jaw, lowered brows and focused eyes.",
        },
        {
          id: "serious",
          name: "Serious",
          text: "A serious look, with firm lips and a level, unsmiling gaze.",
        },
        {
          id: "thoughtful",
          name: "Thoughtful",
          text: "A thoughtful look, with slightly drawn brows and a distant focus.",
        },
        {
          id: "sad",
          name: "Sad",
          text: "A sad look, with raised inner brows, downturned mouth and heavy eyes.",
        },
        {
          id: "crying",
          name: "Crying",
          text: "Crying, with tears on the cheeks, reddened eyes and a trembling mouth.",
        },
        {
          id: "angry",
          name: "Angry",
          text: "An angry look, with brows pulled down and together, a tense jaw and glaring eyes.",
        },
        {
          id: "surprised",
          name: "Surprised",
          text: "A surprised look, with raised brows, wide eyes and parted lips.",
        },
        {
          id: "scared",
          name: "Scared",
          text: "A frightened look, with wide eyes, raised tense brows and a tight open mouth.",
        },
        {
          id: "disgusted",
          name: "Disgusted",
          text: "A disgusted look, with a wrinkled nose, raised upper lip and narrowed eyes.",
        },
        {
          id: "tired",
          name: "Tired",
          text: "A tired look, with drooping eyelids and a slack, drained face.",
        },
        {
          id: "mysterious",
          name: "Mysterious",
          text: "A mysterious look, with a faint knowing smile and half-lidded eyes.",
        },
      ],
    },
    {
      heading: "Strength",
      options: [
        {
          id: "subtle",
          name: "Subtle",
          text: "Keep the expression subtle, barely showing on the face.",
        },
        {
          id: "natural",
          name: "Natural",
          text: "Keep the expression natural and believable, as in a candid photo.",
        },
        {
          id: "exaggerated",
          name: "Exaggerated",
          text: "Push the expression to be bold and theatrical, readable at a glance.",
        },
      ],
    },
    {
      heading: "Eyes",
      options: [
        {
          id: "at-camera",
          name: "Looking at the camera",
          text: "The eyes look straight into the camera.",
        },
        {
          id: "away",
          name: "Looking away",
          text: "The eyes look off to the side, away from the camera.",
        },
        {
          id: "up",
          name: "Looking up",
          text: "The eyes look upward.",
        },
        {
          id: "down",
          name: "Looking down",
          text: "The eyes look downward.",
        },
        {
          id: "closed",
          name: "Eyes closed",
          text: "The eyes are closed.",
        },
      ],
    },
  ],
};

/** Hands go wrong most often in generated images: every prompt says how a real one is built. */
const HAND_ANATOMY =
  "Every visible hand must be anatomically correct: one palm, four fingers and one thumb, five digits in total. Fingers have natural lengths and three segments each, the thumb has two, and joints bend only the way real ones do. Each digit is separate and clearly outlined, never extra, missing, fused, duplicated or melted into an object. The thumb is on the correct side for a left or right hand, and each hand joins its own arm at a natural wrist. A person has no more than two hands. Fingers hidden by the pose or an object stay hidden and are not drawn elsewhere. This holds in every art style. If the pose cannot be drawn correctly, simplify the pose instead of distorting the hand.";

const HANDS: PresetSet = {
  title: "Hands",
  topic: "hands",
  placeholder: "Pick a hand pose",
  label: "Hands",
  onePerGroup: true,
  always: HAND_ANATOMY,
  note: "Rules for correct hands and fingers are always added.",
  groups: [
    {
      heading: "Pose",
      options: [
        {
          id: "relaxed",
          name: "Relaxed at the sides",
          text: "The arms hang at the sides with the hands relaxed, fingers slightly curled.",
        },
        {
          id: "open-palm",
          name: "Open hand",
          text: "One hand is raised and open, the four fingers straight and slightly apart, the thumb out to the side.",
        },
        {
          id: "waving",
          name: "Waving",
          text: "One hand is raised beside the head in a friendly wave, fingers open and slightly apart.",
        },
        {
          id: "pointing",
          name: "Pointing",
          text: "One hand points: the index finger is straight, the other three fingers are curled into the palm, and the thumb rests against them.",
        },
        {
          id: "thumbs-up",
          name: "Thumbs up",
          text: "One hand gives a thumbs up: the thumb points straight up and the four fingers are curled into the palm.",
        },
        {
          id: "peace",
          name: "Peace sign",
          text: "One hand makes a peace sign: the index and middle fingers are straight and spread in a V, and the thumb holds down the curled ring and little fingers.",
        },
        {
          id: "ok",
          name: "OK sign",
          text: "One hand makes an OK sign: the tips of the thumb and index finger touch in a circle, and the other three fingers are straight and slightly fanned.",
        },
        {
          id: "fist",
          name: "Fist",
          text: "One hand is closed in a fist: four fingers curled tightly into the palm, the thumb folded across the outside of them.",
        },
        {
          id: "reaching",
          name: "Reaching out",
          text: "One arm reaches forward with the hand open and the fingers slightly bent.",
        },
        {
          id: "holding",
          name: "Holding an object",
          text: "One hand holds an object with a natural grip: the fingers wrap around it on one side and the thumb closes from the other, all touching its surface without passing through it.",
        },
        {
          id: "cup",
          name: "Holding a cup",
          text: "One hand holds a cup: the four fingers wrap around its side and the thumb rests on the opposite side.",
        },
        {
          id: "chin",
          name: "Hand on the chin",
          text: "One hand rests at the chin in thought, the index finger along the jaw and the other fingers loosely curled below it.",
        },
        {
          id: "hips",
          name: "Hands on the hips",
          text: "Both hands rest on the hips, fingers forward and thumbs behind.",
        },
        {
          id: "pockets",
          name: "Hands in the pockets",
          text: "Both hands are in the pockets, hidden up to the wrists.",
        },
        {
          id: "clasped",
          name: "Hands clasped",
          text: "Both hands are clasped in front of the body, the fingers of one hand wrapped around the other hand, each hand clearly readable.",
        },
        {
          id: "prayer",
          name: "Palms together",
          text: "Both palms are pressed together in front of the chest, the straight fingers of each hand lined up with the other's.",
        },
        {
          id: "heart",
          name: "Heart hands",
          text: "Both hands form a heart: the curved index fingers meet at the top and the thumbs meet at the bottom.",
        },
      ],
    },
    {
      heading: "Which hand",
      options: [
        {
          id: "right",
          name: "Right hand",
          text: "Where the pose takes one hand, use the character's own right hand.",
        },
        {
          id: "left",
          name: "Left hand",
          text: "Where the pose takes one hand, use the character's own left hand.",
        },
        {
          id: "both",
          name: "Both hands",
          text: "Both hands take part in the pose, as a natural left and right pair.",
        },
      ],
    },
    {
      heading: "Side shown",
      options: [
        {
          id: "palm",
          name: "Palm side",
          text: "The palm side faces the camera, so the fingernails are mostly out of view.",
        },
        {
          id: "back-of-hand",
          name: "Back of the hand",
          text: "The back of the hand faces the camera, with knuckles and one fingernail per visible digit.",
        },
        {
          id: "edge",
          name: "From the side",
          text: "The hand is seen from the side, with nearer fingers naturally overlapping the ones behind.",
        },
      ],
    },
  ],
};

const LIGHTING: PresetSet = {
  title: "Lighting & Color",
  topic: "lighting and color",
  placeholder: "Pick lighting and color",
  lead: "Light and color the scene with all of these, working as one setup:",
  groups: [
    {
      heading: "Techniques",
      options: [
        {
          id: "rembrandt",
          name: "Rembrandt Lighting",
          text: "Position your main light (key light) 45 degrees to the side and 45 degrees above the subject to create a distinct triangle of light on the shadow-side cheek.",
        },
        {
          id: "rim",
          name: "Edge / Rim Lighting",
          text: "Place a strong light source directly behind the subject facing the camera to carve them out of a dark background and create a glowing outline.",
        },
        {
          id: "color-harmony",
          name: "Color Grading Harmony",
          text: "Stick to a limited palette (such as complementary teal and orange, or a single dominant hue with a contrasting accent) to prevent the scene from feeling visually cluttered.",
        },
        {
          id: "atmosphere",
          name: "Atmospheric Effects",
          text: "Use subtle volumetric light rays (god rays) or fine dust particles caught in a beam of light to add physical depth to flat spaces.",
        },
      ],
    },
    {
      heading: "Moods",
      options: [
        {
          id: "noir",
          name: "Moody / Noir",
          text: "Rembrandt lighting with monochromatic, desaturated greys and volumetric haze for high-contrast drama.",
        },
        {
          id: "cyberpunk",
          name: "Cyberpunk / Sci-Fi",
          text: "Hard directional neon sources with magenta and cyan palettes, and rain-slicked reflections.",
        },
        {
          id: "golden-hour",
          name: "Natural / Golden Hour",
          text: "Low-angle direct sunlight with warm ambers and dust motes caught in light rays.",
        },
        {
          id: "clinical",
          name: "Clinical / Minimalist",
          text: "Even overhead softboxes with cool whites and a sterile, shadow-free environment.",
        },
        {
          id: "epic",
          name: "Dramatic / Epic",
          text: "Harsh midday sun with teal and orange complementary colors and sharp hard-edged shadows.",
        },
      ],
    },
  ],
};

const CAMERA: PresetSet = {
  title: "Cinematic Camera",
  topic: "camera",
  placeholder: "Pick camera settings",
  lead: "Shoot it with all of these camera settings:",
  groups: [
    {
      heading: "Shots",
      options: [
        {
          id: "portrait",
          name: "Portrait / Close-up",
          text: "85mm/35mm f/1.8 lens at T/1.8–T/2.0, 1/48s shutter, 100–400 ISO, and 2.39:1/1.85:1 aspect ratio for shallow bokeh and subject isolation.",
        },
        {
          id: "wide",
          name: "Wide cinematic",
          text: "24mm/35mm lens at T/2.8–T/4.0, 1/48s shutter, 100–800 ISO, and 2.39:1 aspect ratio for deep focus and environmental context.",
        },
        {
          id: "low-light",
          name: "Low-light / Night",
          text: "35mm f/1.8 lens at T/1.8–T/2.8, 1/48s shutter, 800–3200 ISO, and 2.39:1 aspect ratio to capture night scenes while managing noise.",
        },
        {
          id: "action",
          name: "Action / Movement",
          text: "35–50mm f/2.0 lens at T/2.0–T/2.8, 1/100s–1/200s shutter, 400–800 ISO, and 16:9 or 2.39:1 aspect ratio for sharper motion.",
        },
        {
          id: "dreamy",
          name: "Dreamy / Soft",
          text: "50mm f/1.4 or f/1.8 lens at T/1.8–T/2.2, 1/48s shutter, 200–800 ISO, and 2.39:1 aspect ratio paired with diffusion filters for a soft aesthetic.",
        },
      ],
    },
    {
      heading: "Rules",
      options: [
        {
          id: "shutter",
          name: "180° shutter rule",
          text: "Follow the 180° shutter rule: set shutter speed to double your frame rate (e.g., 1/48s @ 24fps) for natural motion blur.",
          bare: true,
        },
        {
          id: "aperture",
          name: "Aperture and depth of field",
          text: "Aperture controls depth of field: lower T-numbers = more bokeh/background separation; higher = more of the scene in focus.",
          bare: true,
        },
        {
          id: "iso",
          name: "Low ISO",
          text: "Keep ISO as low as possible to preserve dynamic range and minimize noise; raise only when necessary.",
          bare: true,
        },
        {
          id: "aspect",
          name: "Aspect ratio",
          text: "Match your aspect ratio to the platform (2.39:1 for cinemas, 16:9 for web, 4:3 for retro).",
          bare: true,
        },
        {
          id: "composition",
          name: "Composition",
          text: "Use leading lines, rule of thirds, and intentional headroom/lead room.",
        },
      ],
    },
  ],
};

/** Styles by name: the prompt says the name, so each one must stand alone. */
const styles = (names: readonly string[]): PresetOption[] =>
  names.map((name) => ({
    id: name.toLowerCase().replace(/\s+/g, "-"),
    name,
  }));

const STYLE: PresetSet = {
  title: "Style Blending",
  topic: "style",
  placeholder: "Pick styles to blend",
  // No lead: styles blend in a sentence of their own (`styleText`).
  groups: [
    {
      heading: "Character art",
      options: styles([
        "Realistic Character Art",
        "Semi-Realistic Character Art",
        "Stylized Realism",
        "Stylized Character Art",
        "Cartoon Character Art",
        "Exaggerated Character Art",
        "Anime",
        "Chibi",
        "Comic Book Art",
        "Painterly Character Art",
        "Hand-Painted Character Art",
        "Flat Vector Art",
        "Pixel Art",
        "Low-Poly Art",
        "Cel-Shaded Art",
        "Minimalist Character Art",
        "Cute Casual Art",
      ]),
    },
    {
      heading: "Art, genre and photography",
      options: styles([
        "Infrared Photography",
        "Light Painting",
        "Tilt-Shift Photography",
        "Polaroid Photography",
        "Neo-Renaissance Cyberpunk",
        "Surrealist Claymation",
        "Gothic Art Nouveau",
        "Pixel Art Watercolor",
        "Holographic Baroque",
        "Paper Cut Isometric",
        "Sumi-e",
        "Fauvism",
        "Dadaism",
        "Constructivism",
        "Bauhaus",
        "Memphis Design",
        "Cyberpunk",
        "Steampunk",
        "Solarpunk",
        "Dieselpunk",
        "Synthwave",
        "Vaporwave",
        "Dark Fantasy",
        "Magical Realism",
        "Photorealism",
        "Hyperrealism",
        "Surreal Photography",
        "Documentary Photography",
        "Fashion Editorial Photography",
        "Cinematic Photography",
        "Macro Photography",
        "Double Exposure Portraiture",
        "3D Isometric Art",
        "Voxel Art",
        "Photobashing",
      ]),
    },
  ],
};

/** An aspect ratio: `16:9`, what it is, and where it is used. */
function frame(
  width: number,
  height: number,
  look: string,
  use: string,
): PresetOption {
  const name = `${width}:${height}`;
  return {
    id: name.replace(/[:.]/g, "-"),
    name: `${name} ${look}`,
    hint: use,
    ratio: width / height,
    text: `${name} (${look.toLowerCase()}). Compose the whole scene for this frame and keep the subject well inside it. This replaces any other aspect ratio named in this prompt.`,
  };
}

const ASPECT: PresetSet = {
  title: "Aspect Ratio",
  topic: "aspect ratio",
  placeholder: "Pick an aspect ratio",
  label: "Aspect ratio",
  single: "last",
  groups: [
    {
      heading: "Square",
      options: [frame(1, 1, "Square", "Profile pictures, feed posts")],
    },
    {
      heading: "Landscape",
      options: [
        frame(16, 9, "Widescreen", "YouTube, web, presentations"),
        frame(3, 2, "Classic photo", "Camera photos, prints"),
        frame(4, 3, "Standard", "Retro TV, tablets"),
        frame(1.85, 1, "Cinema", "Standard movie frame"),
        frame(2.39, 1, "Wide cinema", "Epic movie frame"),
        frame(21, 9, "Ultrawide", "Ultrawide screens, banners"),
      ],
    },
    {
      heading: "Portrait",
      options: [
        frame(9, 16, "Vertical", "Stories, Reels, TikTok, Shorts"),
        frame(4, 5, "Tall post", "Instagram feed"),
        frame(3, 4, "Portrait", "Portraits, product shots"),
        frame(2, 3, "Tall photo", "Posters, Pinterest"),
      ],
    },
  ],
};

export const PRESETS: Record<PresetKind, PresetSet> = {
  identity: IDENTITY,
  position: POSITION,
  expression: EXPRESSION,
  hands: HANDS,
  lighting: LIGHTING,
  camera: CAMERA,
  style: STYLE,
  aspect: ASPECT,
};

/** Every set, in the order the board offers them. */
export const PRESET_KINDS: readonly PresetKind[] = [
  "identity",
  "position",
  "expression",
  "hands",
  "lighting",
  "camera",
  "style",
  "aspect",
];

export const isPresetKind = (value: unknown): value is PresetKind =>
  PRESET_KINDS.some((kind) => kind === value);

const BY_ID = new Map(
  PRESET_KINDS.map((kind) => [
    kind,
    new Map(
      PRESETS[kind].groups.flatMap((g) => g.options).map((o) => [o.id, o]),
    ),
  ]),
);

/** The ids a new node of set `kind` starts with. */
export function initialPicks(kind: PresetKind) {
  const { initial } = PRESETS[kind];
  return initial ? [initial] : [];
}

/** `picks` after option `id` was pressed in the dropdown. */
export function withPick(
  kind: PresetKind,
  picks: readonly string[],
  id: string,
) {
  const { single, onePerGroup, groups } = PRESETS[kind];
  if (single) return [id];
  if (picks.includes(id)) return picks.filter((p) => p !== id);
  if (!onePerGroup) return [...picks, id];
  const group = groups.find((g) => g.options.some((o) => o.id === id));
  const kept = picks.filter((p) => !group?.options.some((o) => o.id === p));
  return [...kept, id];
}

/**
 * The options `picks` name, in the order picked; unknown ids are skipped.
 * Of a one-choice set, the one that counts ({@link PresetSet.single}); with
 * one option per group, the last of each group, in the groups' order.
 */
export function pickedOptions(kind: PresetKind, picks: readonly string[]) {
  const { single, onePerGroup, groups } = PRESETS[kind];
  if (onePerGroup) {
    return groups.flatMap(({ options }) => {
      const last = picks.findLast((id) => options.some((o) => o.id === id));
      return options.filter((o) => o.id === last);
    });
  }
  if (single === "strongest") {
    return groups
      .flatMap((g) => g.options)
      .filter((o) => picks.includes(o.id))
      .slice(0, 1);
  }
  const named = [...new Set(picks)].flatMap(
    (id) => BY_ID.get(kind)?.get(id) ?? [],
  );
  // `picks` may repeat an id: the last one that names an option.
  if (single === "last") {
    const last = picks.findLast((id) => named.some((o) => o.id === id));
    return named.filter((o) => o.id === last);
  }
  return named;
}

/** Whether a node of set `kind` with these picks adds to the prompt. */
export const hasPrompt = (kind: PresetKind, picks: readonly string[]) =>
  Boolean(PRESETS[kind].always) || pickedOptions(kind, picks).length > 0;

/** `a`, `a and b`, `a, b and c`. */
function listed(names: readonly string[]) {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** One style by name; several as one blend, the first picked in the lead. */
function styleText(
  options: readonly PresetOption[],
  bold: (text: string) => string,
) {
  const [first, ...others] = options.map((o) => bold(o.name));
  if (!others.length) return `${bold("Style:")} ${options[0].name}.`;
  const rest = others.length === 1 ? others[0] : "the others";
  return `Blend ${first} with ${listed(others)} into one cohesive style. Let ${first} lead and weave ${rest} through its color, texture and detail, so the result reads as a single style, not a collage.`;
}

/** What one preset node holds. */
export type PresetPicks = { preset: PresetKind; picks: readonly string[] };

/**
 * The prompt of one preset node, or of several linked in a row. Nodes of
 * the same set count as one: their options come together, repeats once
 * (some sets keep one option, or one per group: {@link pickedOptions}).
 * Different sets keep a part each, under a line that joins them into one
 * scene. Empty while nothing is picked, unless a set always says something
 * ({@link PresetSet.always}).
 *
 * @param inline - For a place that holds one line: no Markdown marks, no
 *   line breaks.
 */
export function presetPrompt(nodes: readonly PresetPicks[], inline = false) {
  const pooled = new Map<PresetKind, string[]>();
  for (const { preset, picks } of nodes) {
    pooled.set(preset, [...(pooled.get(preset) ?? []), ...picks]);
  }
  const bold = (text: string) => (inline ? text : `**${text}**`);
  const topics: string[] = [];
  const parts: string[] = [];
  for (const [kind, picks] of pooled) {
    const options = pickedOptions(kind, picks);
    if (!hasPrompt(kind, picks)) continue;
    const { topic, lead, label, onePerGroup, always } = PRESETS[kind];
    topics.push(topic);
    if (kind === "style") {
      parts.push(styleText(options, bold));
      continue;
    }
    if (onePerGroup) {
      const texts = [...options.map((o) => o.text), always]
        .filter(Boolean)
        .join(" ");
      parts.push(label ? `${bold(`${label}:`)} ${texts}` : texts);
      continue;
    }
    if (lead && options.length > 1) parts.push(lead);
    for (const { name, text = "", bare } of options) {
      parts.push(bare ? text : `${bold(`${label ?? name}:`)} ${text}`);
    }
  }
  if (topics.length > 1) {
    // Commas even for two: "lighting and color" has an "and" of its own.
    parts.unshift(
      `Bring these directions together in one cohesive scene: ${topics.join(", ")}.`,
    );
  }
  return parts.join(inline ? " " : "\n\n");
}
